"""Smoke test for the Python stdio SDK. Run after `npm run build`.

    python sdks/python/test_smoke.py
"""

from __future__ import annotations

from axion_sdk import AxionClient, AxionMcpError
from hybridact_sdk import HybridActClient, HybridActMcpError


def main() -> None:
    assert HybridActClient is AxionClient
    assert HybridActMcpError is AxionMcpError
    with AxionClient() as client:
        assert client.server_info["name"] == "axion-mcp"
        assert client.server_info["title"] == "Evolith"
        tool_names = [tool["name"] for tool in client.list_tools()]
        assert tool_names == [
            "observe",
            "act_batch",
            "inspect_roi",
            "resume_hitl",
            "request_human_takeover",
        ], tool_names

        observation = client.observe()
        assert observation["status"] == "OBSERVED"
        assert observation["snapshot"]["view"] == "compact"

        result = client.act_batch(
            [
                {"op": "fill", "ref": "e2", "value": "客户拜访交通费"},
                {"op": "fill", "ref": "e3", "value": "128.50"},
                {"op": "check", "ref": "e4"},
            ],
            expected_epoch=observation["snapshot"]["epoch"],
        )
        assert result["status"] == "VERIFIED", result
        assert [receipt["code"] for receipt in result["receipts"]] == [
            "VALUE_VERIFIED",
            "VALUE_VERIFIED",
            "CHECKBOX_VERIFIED",
        ]

        waiting = client.act_batch([{"op": "click", "ref": "e8"}])
        assert waiting["status"] == "WAITING_FOR_HUMAN", waiting
        assert waiting["block"]["code"] == "HIGH_RISK_ACTION"
        resumed = client.resume_hitl("resume")
        assert resumed["status"] == "VERIFIED", resumed

        roi = client.inspect_roi(
            "找出订单最高的一天",
            region_rect={"x": 200, "y": 200, "width": 640, "height": 360},
        )
        assert roi["status"] == "VISION_RESULT", roi
        assert 448 <= roi["roi"]["longEdge"] <= 768

    print("Python SDK smoke OK: 5 tools, verified batch, HITL resume, ROI result")


if __name__ == "__main__":
    main()
