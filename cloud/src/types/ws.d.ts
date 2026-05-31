declare module 'ws' {
  export class WebSocket {
    constructor(url: string);
    onopen: ((event: any) => void) | null;
    onmessage: ((event: any) => void) | null;
    onerror: ((event: any) => void) | null;
    onclose: ((event: any) => void) | null;
    send(data: string): void;
    close(): void;
    readyState: number;
  }
  export class WebSocketServer {
    constructor(options: any);
    on(event: string, callback: any): void;
  }
}
