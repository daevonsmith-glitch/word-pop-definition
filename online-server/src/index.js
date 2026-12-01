// Cloudflare Worker for Word Pop: Definition online play.
//   wss://<your-worker>/match?mode=1v1&level=0&name=D      find opponents
//   wss://<your-worker>/room/ABCDE?create=1&mode=2v2&...  start a private game
//   wss://<your-worker>/room/ABCDE?name=D                  join a private game
import { RoomGame, Matchmaker as MatchQueue, validMode, validLevel } from "./game.js";

const text = (body, status = 200) => new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8", "access-control-allow-origin": "*" } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/" || url.pathname === "/health") return text("Word Pop: Definition online server is running.");
    if ((request.headers.get("Upgrade") || "").toLowerCase() !== "websocket") return text("This address is for the game app.", 426);
    if (url.pathname === "/match") return env.MATCH.get(env.MATCH.idFromName("everyone")).fetch(request);
    const m = url.pathname.match(/^\/room\/([A-Z0-9]{4,8})$/);
    if (m) return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(request);
    return text("Not found", 404);
  },
};

// Wraps a Cloudflare WebSocket so the game rules can send to it.
function connection(ws) {
  return {
    send(msg) { try { ws.send(JSON.stringify(msg)); } catch (e) {} },
    close() { try { ws.close(1000, "done"); } catch (e) {} },
  };
}
function wire(ws, conn, onMessage, onClose) {
  ws.addEventListener("message", ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } onMessage(m); });
  ws.addEventListener("close", () => { onClose(); try { ws.close(1000, "bye"); } catch (e) {} });
  ws.addEventListener("error", () => onClose());
}

export class Room {
  constructor(ctx, env) { this.ctx = ctx; this.game = null; }
  async fetch(request) {
    const url = new URL(request.url);
    const code = url.pathname.split("/").pop();
    const p = url.searchParams;
    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    const conn = connection(server);
    if (this.game && p.get("create") === "1") {
      conn.send({ t: "error", msg: "That code is being used for a game right now. Tap New for a different code, or try again in a minute." });
      conn.close();
      return new Response(null, { status: 101, webSocket: client });
    }
    if (!this.game) {
      if (p.get("create") !== "1" && p.get("quick") !== "1") {
        conn.send({ t: "error", msg: "No game with that code. Check the code and try again." });
        conn.close();
        return new Response(null, { status: 101, webSocket: client });
      }
      this.game = new RoomGame({ code, mode: validMode(p.get("mode")), level: validLevel(p.get("level")),
        size: p.get("size"), quick: p.get("quick") === "1", onEmpty: () => { this.game = null; } });
    }
    const game = this.game;
    wire(server, conn, m => game.message(conn, m), () => game.leave(conn));
    game.join(conn, p.get("name"));
    return new Response(null, { status: 101, webSocket: client });
  }
}

export class Matchmaker {
  constructor(ctx, env) { this.ctx = ctx; this.mm = null; }
  async fetch(request) {
    const p = new URL(request.url).searchParams;
    if (!this.mm) this.mm = new MatchQueue();
    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    const conn = connection(server);
    const mm = this.mm;
    wire(server, conn, () => {}, () => mm.leave(conn));
    mm.join(conn, { mode: p.get("mode"), level: p.get("level"), name: p.get("name") });
    return new Response(null, { status: 101, webSocket: client });
  }
}
