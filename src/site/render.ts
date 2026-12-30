import type { ActorState, WorldState } from "../core/runtime.ts";

function ellipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}
function drawSprite(ctx: CanvasRenderingContext2D, sprite: string) {
  // Original vector illustrations, not copied Greenfoot artwork.
  if (sprite === "rocket") {
    ctx.fillStyle = "#dce9ee";
    ctx.beginPath();
    ctx.moveTo(23, 0);
    ctx.lineTo(-13, -12);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-13, 12);
    ctx.closePath();
    ctx.fill();
    ellipse(ctx, 6, 0, 5, 5, "#539ccc");
    return;
  }
  if (sprite === "asteroid") {
    ctx.fillStyle = "#827a83";
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const angle = (i * Math.PI * 2) / 9;
      const radius = i % 2 === 0 ? 20 : 15;
      ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    ctx.closePath();
    ctx.fill();
    ellipse(ctx, -5, -4, 5, 4, "#524954");
    ellipse(ctx, 7, 6, 3, 3, "#524954");
    return;
  }
  if (sprite === "shot") {
    ellipse(ctx, 0, 0, 10, 3, "#ffdf75");
    return;
  }
  if (sprite === "leaf") {
    ctx.fillStyle = "#468849";
    ctx.beginPath();
    ctx.moveTo(-14, 11);
    ctx.bezierCurveTo(-26, -19, 18, -24, 24, -18);
    ctx.bezierCurveTo(22, 13, -3, 23, -14, 11);
    ctx.fill();
    ctx.strokeStyle = "#d5efb4";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-19, 17);
    ctx.lineTo(14, -12);
    ctx.stroke();
    return;
  }
  if (sprite === "wombat") {
    ellipse(ctx, -9, 15, 8, 5, "#7c5136");
    ellipse(ctx, 8, 15, 8, 5, "#7c5136");
    ellipse(ctx, -5, 0, 19, 15, "#956747");
    ellipse(ctx, 13, -2, 13, 12, "#b48966");
    ellipse(ctx, 5, -12, 5, 7, "#b48966");
    ellipse(ctx, 16, -13, 5, 6, "#956747");
    ellipse(ctx, 17, -6, 2.4, 2.4, "#242620");
    ellipse(ctx, 25, 1, 4, 3, "#39302c");
    return;
  }
  if (sprite === "worm") {
    // An original little curved worm, sized to the starter collision radius.
    ctx.strokeStyle = "#96615a";
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-14, 6);
    ctx.bezierCurveTo(-5, -15, 4, 15, 14, -5);
    ctx.stroke();
    ctx.strokeStyle = "#e6a29a";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-14, 5);
    ctx.bezierCurveTo(-5, -14, 4, 16, 14, -6);
    ctx.stroke();
    return;
  }
  if (sprite === "lobster") {
    // Original elongated lobster with two large claws facing forward.
    ctx.strokeStyle = "#752f40";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-10 + i * 7, side * 5);
        ctx.lineTo(-15 + i * 7, side * 14);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(5, side * 6);
      ctx.lineTo(16, side * 13);
      ctx.stroke();
      ellipse(ctx, 22, side * 13, 10, 7, "#a13e50");
      ellipse(ctx, 28, side * 10, 3, 3, "#ead8b6");
      ellipse(ctx, 9, side * 4, 2, 2, "#30242b");
    }
    ellipse(ctx, -19, 0, 7, 8, "#a13e50");
    ellipse(ctx, -10, 0, 10, 8, "#b95a69");
    ellipse(ctx, 2, 0, 12, 9, "#c9565e");
    return;
  }
  if (sprite === "crab") {
    ctx.strokeStyle = "#a44537";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    for (const dir of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-8 + i * 7, dir * 8);
        ctx.lineTo(-15 + i * 10, dir * 18);
        ctx.stroke();
      }
    }
    ellipse(ctx, 0, 0, 16, 12, "#de6d52");
    for (const dir of [-1, 1]) {
      ellipse(ctx, 16, dir * 10, 6, 8, "#b34b39");
      ellipse(ctx, 12, dir * 6, 3, 4, "#f8c9ad");
      ellipse(ctx, 13, dir * 6, 1.6, 1.6, "#382e29");
    }
    return;
  }
  ellipse(ctx, 0, 0, 16, 16, "#527db3");
  ellipse(ctx, 9, -5, 3, 3, "#fff");
  ellipse(ctx, 9, 5, 3, 3, "#fff");
}
export function drawWorld(
  canvas: HTMLCanvasElement,
  state: WorldState | undefined,
  selected: number | null,
  theme?: "space",
) {
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#b4d596";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (!state) {
    return;
  }
  const { width, height, cellSize } = state;
  const sx = canvas.width / width,
    sy = canvas.height / height;
  if (theme === "space") {
    ctx.fillStyle = "#15243b";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < 95; i++) {
      ellipse(
        ctx,
        (i * 113.57) % canvas.width,
        (i * 79.63) % canvas.height,
        1,
        1,
        "#dce9ee88",
      );
    }
  } else if (cellSize > 1) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        ctx.fillStyle = (x + y) % 2 ? "#b7d6a1" : "#c6e0ad";
        ctx.fillRect(x * sx, y * sy, sx + 0.5, sy + 0.5);
      }
    }
    ctx.strokeStyle = "#47765335";
    ctx.lineWidth = 1;
    for (let x = 1; x < width; x++) {
      ctx.beginPath();
      ctx.moveTo(x * sx, 0);
      ctx.lineTo(x * sx, canvas.height);
      ctx.stroke();
    }
    for (let y = 1; y < height; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * sy);
      ctx.lineTo(canvas.width, y * sy);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = "#ead8b6";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < 90; i++) {
      const x = (i * 113.57) % canvas.width,
        y = (i * 79.63) % canvas.height;
      ellipse(ctx, x, y, 1.2, 0.8, "#b9a37b55");
    }
  }
  for (const actor of [...state.actors].sort(
    (a, b) =>
      Number(!["leaf", "worm"].includes(a.sprite)) -
      Number(!["leaf", "worm"].includes(b.sprite)),
  )) {
    const px = (actor.x + 0.5) * sx,
      py = (actor.y + 0.5) * sy;
    const scale =
      cellSize > 1 ? Math.min(sx, sy) / 57 : Math.min(sx, sy) * 0.82;
    ctx.save();
    ctx.translate(px, py);
    if (actor.id === selected) {
      ctx.strokeStyle = "#173d35";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, 27 * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.rotate((actor.rotation * Math.PI) / 180);
    ctx.scale(scale, scale);
    if (actor.text !== undefined) {
      ctx.font = "bold 23px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const width = ctx.measureText(actor.text).width + 18;
      ctx.fillStyle = "#f6f0d4";
      ctx.fillRect(-width / 2, -16, width, 32);
      ctx.fillStyle = "#173d35";
      ctx.fillText(actor.text, 0, 0);
    } else {
      drawSprite(ctx, actor.sprite);
    }
    ctx.restore();
  }
}
export function hitTest(
  state: WorldState,
  x: number,
  y: number,
): ActorState | undefined {
  return [...state.actors]
    .reverse()
    .find(
      (a) => Math.hypot(a.x - x, a.y - y) <= (state.cellSize > 1 ? 0.68 : 24),
    );
}
