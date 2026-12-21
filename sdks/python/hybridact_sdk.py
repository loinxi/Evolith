"""Compatibility imports for clients written before the Evolith rename."""

if __package__:
    from .axion_sdk import AxionClient as HybridActClient, AxionMcpError as HybridActMcpError, main
else:
    from axion_sdk import AxionClient as HybridActClient, AxionMcpError as HybridActMcpError, main

__all__ = ["HybridActClient", "HybridActMcpError"]


if __name__ == "__main__":
    main()
