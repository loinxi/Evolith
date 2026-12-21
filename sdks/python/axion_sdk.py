"""Minimal dependency-free Python client for the Evolith stdio server.

The client speaks MCP JSON-RPC 2.0 over newline-delimited stdio. It is a thin
transport wrapper: engine semantics stay in the TypeScript core. Requires the
Node server to be built first (``npm run build``) and Node 22+ on PATH.

Example::

    from axion_sdk import AxionClient

    with AxionClient() as client:
        obs = client.observe()
        epoch = obs["snapshot"]["epoch"]
        result = client.act_batch(
            [{"op": "fill", "ref": "e2", "value": "客户拜访交通费"}],
            expected_epoch=epoch,
        )
        print(result["status"])
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path
from typing import Any, Mapping, Sequence


class AxionMcpError(RuntimeError):
    """Raised when the MCP server returns isError=true or aborts unusually."""


class AxionClient:
    """Synchronous stdio MCP client for Evolith."""

    def __init__(
        self,
        command: str | None = None,
        args: Sequence[str] | None = None,
        cwd: str | os.PathLike[str] | None = None,
        env: Mapping[str, str] | None = None,
        protocol_version: str = "2025-06-18",
    ) -> None:
        repo_root = Path(__file__).resolve().parents[2]
        self._command = command or "node"
        self._args = list(args) if args is not None else [str(repo_root / "dist" / "cli.js"), "mcp"]
        self._cwd = str(cwd) if cwd is not None else str(repo_root)
        self._protocol_version = protocol_version
        self._next_id = 1
        self._proc: subprocess.Popen[str] | None = None

        child_env = os.environ.copy()
        if env:
            child_env.update(env)
        try:
            self._proc = subprocess.Popen(
                [self._command, *self._args],
                cwd=self._cwd,
                env=child_env,
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                encoding="utf-8",
                errors="replace",
                bufsize=1,
            )
        except FileNotFoundError as exc:
            raise AxionMcpError(
                f"Cannot start MCP server with command {self._command!r}. Install Node 22+ and run npm run build."
            ) from exc

        response = self._request(
            "initialize",
            {
                "protocolVersion": self._protocol_version,
                "capabilities": {},
                "clientInfo": {"name": "axion-python-sdk", "version": "0.1.0"},
            },
        )
        self.server_info: dict[str, Any] = response.get("serverInfo", {})
        self.negotiated_protocol: str = response.get("protocolVersion", self._protocol_version)
        self._notify("notifications/initialized", {})

    # ------------------------------------------------------------------ context manager
    def __enter__(self) -> "AxionClient":
        return self

    def __exit__(self, *_exc: object) -> None:
        self.close()

    def close(self) -> None:
        proc = self._proc
        if proc is None:
            return
        self._proc = None
        try:
            if proc.stdin:
                proc.stdin.close()
            proc.wait(timeout=4)
        except Exception:
            try:
                proc.kill()
                proc.wait(timeout=2)
            except Exception:
                pass

    # ------------------------------------------------------------------ JSON-RPC internals
    def _notify(self, method: str, params: Mapping[str, Any]) -> None:
        assert self._proc is not None and self._proc.stdin is not None
        message = {"jsonrpc": "2.0", "method": method, "params": dict(params)}
        self._proc.stdin.write(json.dumps(message, ensure_ascii=False) + "\n")
        self._proc.stdin.flush()

    def _request(self, method: str, params: Mapping[str, Any]) -> dict[str, Any]:
        assert self._proc is not None and self._proc.stdin is not None and self._proc.stdout is not None
        request_id = self._next_id
        self._next_id += 1
        message = {"jsonrpc": "2.0", "id": request_id, "method": method, "params": dict(params)}
        self._proc.stdin.write(json.dumps(message, ensure_ascii=False) + "\n")
        self._proc.stdin.flush()

        while True:
            line = self._proc.stdout.readline()
            if line == "":
                stderr = ""
                try:
                    if self._proc.stderr is not None:
                        stderr = self._proc.stderr.read()
                except Exception:
                    pass
                raise AxionMcpError(
                    f"MCP server closed stdout while waiting for {method!r} response. {stderr[-2000:]}"
                )
            line = line.strip()
            if not line:
                continue
            try:
                payload = json.loads(line)
            except json.JSONDecodeError:
                # Server diagnostics should go to stderr, but tolerate stray lines.
                continue
            if payload.get("id") != request_id:
                continue
            if "error" in payload:
                error = payload["error"]
                raise AxionMcpError(f"{method} failed: {error.get('code')} {error.get('message')}")
            return payload.get("result", {})

    # ------------------------------------------------------------------ MCP API
    def list_tools(self) -> list[dict[str, Any]]:
        result = self._request("tools/list", {})
        return list(result.get("tools", []))

    def call_tool(self, name: str, arguments: Mapping[str, Any] | None = None) -> Any:
        result = self._request("tools/call", {"name": name, "arguments": dict(arguments or {})})
        text_blocks = [block.get("text", "") for block in result.get("content", []) if block.get("type") == "text"]
        text = text_blocks[0] if text_blocks else ""
        if result.get("isError"):
            raise AxionMcpError(f"{name} failed: {text}")
        value = json.loads(text) if text else None
        for block in result.get("content", []):
            if block.get("type") == "image" and isinstance(value, dict):
                value["imageBase64"] = block["data"]
        return value

    # ------------------------------------------------------------------ Evolith convenience methods
    def observe(self, view: str | None = None, region: str | None = None) -> dict[str, Any]:
        args: dict[str, Any] = {}
        if view is not None:
            args["view"] = view
        if region is not None:
            args["region"] = region
        return self.call_tool("observe", args)

    def act_batch(
        self,
        steps: Sequence[Mapping[str, Any]],
        expected_epoch: int | None = None,
        abort_on_mutation: bool | None = None,
    ) -> dict[str, Any]:
        args: dict[str, Any] = {"steps": [dict(step) for step in steps]}
        if expected_epoch is not None:
            args["expected_epoch"] = expected_epoch
        if abort_on_mutation is not None:
            args["abort_on_mutation"] = abort_on_mutation
        return self.call_tool("act_batch", args)

    def inspect_roi(
        self,
        query: str,
        target_ref: str | None = None,
        region_rect: Mapping[str, float] | None = None,
    ) -> dict[str, Any]:
        args: dict[str, Any] = {"query": query}
        if target_ref is not None:
            args["target_ref"] = target_ref
        if region_rect is not None:
            args["region_rect"] = dict(region_rect)
        return self.call_tool("inspect_roi", args)

    def resume_hitl(self, decision: str = "resume") -> dict[str, Any]:
        return self.call_tool("resume_hitl", {"decision": decision})

    def request_human_takeover(self, reason: str) -> dict[str, Any]:
        return self.call_tool("request_human_takeover", {"reason": reason})


def main() -> None:
    with AxionClient() as client:
        tools = [tool["name"] for tool in client.list_tools()]
        print("Evolith tools:", ", ".join(tools))
        observation = client.observe()
        print("snapshot:", observation["snapshot"]["view"])
        print(observation["snapshot"]["rendered"])


if __name__ == "__main__":
    main()
