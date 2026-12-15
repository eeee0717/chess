export function createHost(player) {
  const source = typeof document !== "undefined" && document.querySelector('meta[name="pawn-worker"]')?.content;
  let worker;
  let cancelScore;
  const host = {
    call(name, input) {
      if (name === "pawn.available") return !!source && typeof Worker !== "undefined";
      if (!source || (name !== "pawn.score" && name !== "pawn.value")) throw new Error(`Unknown host call ${name}`);
      cancelScore?.();
      const timeout = worker ? 25000 : 120000;
      worker ??= new Worker(new URL(source, document.baseURI), { type: "module" });
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => fail("Pawn timed out"), timeout);
        function finish() {
          clearTimeout(timer);
          cancelScore = undefined;
          worker.onmessage = worker.onerror = null;
        }
        function fail(message) {
          finish();
          worker.terminate();
          worker = undefined;
          reject(new Error(message));
        }
        cancelScore = () => fail("Pawn request superseded");
        worker.onerror = event => fail(event.message);
        worker.onmessage = ({ data }) => {
          if (data.error) return fail(data.error);
          finish();
          resolve(name === "pawn.value" ? data.value : data.scores);
        };
        worker.postMessage(input);
      });
    },
  };
  if (typeof document === "undefined") return host;

  const boardAt = event => event.target.closest?.('[data-testid="chessboard"]');
  let drawing;

  function report(phase, event) {
    const bounds = drawing.board.getBoundingClientRect();
    player.hostEvent("board.mark", {
      phase, color: drawing.color,
      x: 8 * (event.clientX - bounds.left) / bounds.width,
      y: 8 * (event.clientY - bounds.top) / bounds.height,
    });
  }

  function cancel() {
    if (!drawing) return;
    drawing = undefined;
    player.hostEvent("board.mark", { phase: "cancel" });
  }

  document.addEventListener("contextmenu", event => {
    if (boardAt(event) || drawing) event.preventDefault();
  });
  document.addEventListener("pointerdown", event => {
    const board = boardAt(event);
    if (!board || event.pointerType === "touch" || !event.isPrimary) return;
    const right = event.button === 2;
    if (!right && !(event.button === 0 && event.shiftKey)) return;
    event.preventDefault();
    event.stopPropagation();
    const red = right && (event.shiftKey || event.ctrlKey);
    const blue = event.altKey || event.metaKey || event.getModifierState("AltGraph");
    const color = blue ? (red ? "yellow" : "blue") : (red ? "red" : "green");
    drawing = { board, color, id: event.pointerId };
    board.setPointerCapture(event.pointerId);
    report("start", event);
  }, true);
  document.addEventListener("pointermove", event => {
    if (drawing?.id === event.pointerId) report("move", event);
  });
  document.addEventListener("pointerup", event => {
    if (drawing?.id !== event.pointerId) return;
    report("end", event);
    drawing = undefined;
  });
  document.addEventListener("lostpointercapture", event => {
    if (drawing?.id === event.pointerId) cancel();
  });
  window.addEventListener("blur", cancel);
  return host;
}
