# SouthStack finetune notes

This finetuned build keeps the same core Host/Peer/WebSocket/WebRTC/WebLLM architecture and focuses on bug fixes and stability.

## Key fixes

1. **WebRTC handshake stability improved**
   - Prevents repeated offer restarts while a direct P2P channel is still negotiating.
   - Clears stale reconnect timers and negotiation flags more safely.
   - Makes direct host↔peer links more reliable during room updates and profile changes.

2. **Socket reconnect recovery improved**
   - Clients automatically attempt to rejoin their existing room after signaling reconnects.
   - If a room no longer exists, stale room UI state is cleared cleanly.

3. **Host promotion bug fixed**
   - When the host disconnects, the promoted client is now forced into real `host` mode on both server and client side.
   - Prevents promoted hosts from being stuck in peer mode and losing orchestration ability.

4. **Room UI cleanup improved**
   - Room code and host labels now reset correctly after leaving a room or failed rejoin.

## Core idea preserved

- WebSocket signaling server remains the coordination layer.
- WebRTC direct transport remains the preferred peer data path.
- Browser-based WebLLM agent model loading and distributed file-task execution remain unchanged conceptually.
- Monaco IDE, snapshot sync, local execution, and voice/chat flows are preserved.
