import type { ClientMessage, HostMessage } from '@couch-chaos/protocol';

// Soon the first time: a host that has installed or removed a game is back within a moment.
const FIRST_RETRY_MS = 150;
const LAST_RETRY_MS = 4000;

export interface Connection {
  /** Returns false if the message could not be sent because there is no connection. */
  send(message: ClientMessage): boolean;
  /** Drops the current socket and opens a new one. */
  reconnect(): void;
  /** Closes for good, until reconnect() is called. */
  stop(): void;
}

export interface ConnectionEvents {
  open(): void;
  message(message: HostMessage): void;
  lost(): void;
}

export function connect(events: ConnectionEvents): Connection {
  let socket: WebSocket | null = null;
  let timer: number | undefined;
  let delay = FIRST_RETRY_MS;

  function drop(): void {
    window.clearTimeout(timer);
    if (!socket) return;
    socket.onopen = socket.onmessage = socket.onclose = null;
    socket.close();
    socket = null;
  }

  function open(): void {
    drop();
    socket = new WebSocket(`ws://${location.host}/ws`);
    socket.onopen = () => {
      delay = FIRST_RETRY_MS;
      events.open();
    };
    socket.onmessage = (event) => events.message(JSON.parse(String(event.data)) as HostMessage);
    socket.onclose = () => {
      socket = null;
      events.lost();
      timer = window.setTimeout(open, delay);
      delay = Math.min(delay * 2, LAST_RETRY_MS);
    };
  }

  open();

  return {
    send(message) {
      if (socket?.readyState !== WebSocket.OPEN) return false;
      socket.send(JSON.stringify(message));
      return true;
    },
    reconnect: open,
    stop: drop,
  };
}

/** A random command id. crypto.randomUUID is not available over plain HTTP. */
export function newCommandId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
