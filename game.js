const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const W = 480, H = 720;
const road = { left: 70, right: 410, width: 340 };
const keys = {};
let state = 'intro';
let lastTime = 0;
let roadOffset = 0;
let distance = 0;
let best = Number(localStorage.getItem('pixelRallyBest') || 0);
let speed = 0;
let spawnTimer = 0;
let houses = [];
let traffic = [];

const player = { x: W / 2 - 28, y: 610, w: 56, h: 92, laneVelocity: 0 };

const intro = document.getElementById('intro');
const gameOver = document.getElementById('gameOver');
const hud = document.getElementById('hud');
const speedEl = document.getElementById('speed');
const distanceEl = document.getElementById('distance');
const bestEl = document.getElementById('best');

function resetGame() {
  state = 'playing';
  roadOffset = 0; distance = 0; speed = 0; spawnTimer = 0;
  traffic = []; player.x = W / 2 - player.w / 2; player.y = 610;
  houses = [];
  for (let y = -100; y < H + 120; y += 150) addHouses(y);
  intro.classList.remove('active'); gameOver.classList.remove('active'); hud.classList.add('active');
  lastTime = performance.now();
}

function addHouses(y) {
  houses.push({ side:-1, y, variant:Math.random() > .5 ? 0 : 1, offset:15 + Math.random()*8 });
  houses.push({ side:1, y, variant:Math.random() > .5 ? 0 : 1, offset:15 + Math.random()*8 });
}

function spawnTraffic() {
  const lanes = [132, 210, 288, 366];
  const lane = lanes[Math.floor(Math.random()*lanes.length)];
  const isTruck = Math.random() < .28;
  traffic.push({ x:lane - (isTruck ? 30 : 24), y:-120, w:isTruck ? 60 : 48, h:isTruck ? 120 : 86, truck:isTruck, color:['#ef5b63','#f2ae49','#55a9de','#9ad15b'][Math.floor(Math.random()*4)], passed:false });
}

function rectsOverlap(a,b) {
  const padX = 7, padTop = 8, padBottom = 10;
  return a.x + padX < b.x + b.w - padX && a.x + a.w - padX > b.x + padX && a.y + padTop < b.y + b.h - padBottom && a.y + a.h - padBottom > b.y + padTop;
}

function update(dt) {
  if (state !== 'playing') return;
  const seconds = dt / 1000;
  if (keys.ArrowUp) speed += 38 * seconds;
  else speed -= 10 * seconds;
  if (keys.ArrowDown) speed -= 55 * seconds;
  speed = Math.max(55, Math.min(220, speed));

  const steer = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0);
  player.laneVelocity += steer * 780 * seconds;
  player.laneVelocity *= Math.pow(.055, seconds);
  player.x += player.laneVelocity * seconds;
  player.x = Math.max(road.left + 12, Math.min(road.right - player.w - 12, player.x));
  if ((player.x <= road.left + 12 && steer < 0) || (player.x >= road.right - player.w - 12 && steer > 0)) player.laneVelocity *= -.15;

  const scroll = speed * 2.5 * seconds;
  roadOffset = (roadOffset + scroll) % 72;
  distance += speed * seconds * .12;

  houses.forEach(h => {
    h.y += scroll;
    if (h.y > H + 130) { h.y -= H + 280; h.variant = Math.random() > .5 ? 0 : 1; }
  });

  spawnTimer -= seconds;
  if (spawnTimer <= 0) {
    spawnTraffic();
    const intensity = Math.max(.55, 1.25 - speed / 260);
    spawnTimer = intensity + Math.random()*(.55);
  }

  traffic.forEach(t => {
    t.y += (scroll + 28 * seconds * (t.truck ? .65 : 1));
    if (rectsOverlap(player,t)) endGame();
  });
  traffic = traffic.filter(t => t.y < H + 150);

  speedEl.textContent = Math.round(speed * 1.45);
  distanceEl.textContent = Math.round(distance);
  bestEl.textContent = Math.max(best, Math.round(distance));
}

function endGame() {
  if (state !== 'playing') return;
  state = 'gameover';
  const result = Math.round(distance);
  if (result > best) { best = result; localStorage.setItem('pixelRallyBest', best); }
  document.getElementById('finalDistance').textContent = result + ' m';
  document.getElementById('bestDistance').textContent = best + ' m';
  gameOver.classList.add('active'); hud.classList.remove('active');
}

function pxRect(x,y,w,h,color) { ctx.fillStyle=color; ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h)); }

function drawBackground() {
  pxRect(0,0,W,H,'#68a85d');
  // grass texture
  for (let y=-20 + roadOffset*.35%20; y<H; y+=20) {
    for (let x=(y/20%2)*14; x<W; x+=28) {
      pxRect(x,y,3,3,(Math.floor(y/20+x/28)%2?'#5b984f':'#79b66b'));
    }
  }
  // shoulders and road
  pxRect(road.left-18,0,18,H,'#c8b899'); pxRect(road.right,0,18,H,'#c8b899');
  pxRect(road.left,0,road.width,H,'#4a4a5a');
  pxRect(road.left,0,6,H,'#d9c8a5'); pxRect(road.right-6,0,6,H,'#d9c8a5');

  // road rumble strips
  for (let y=-72+roadOffset;y<H;y+=72){ pxRect(road.left+8,y,7,36,'#e9e4c9'); pxRect(road.left+8,y+36,7,36,'#ce6a5e'); pxRect(road.right-15,y,7,36,'#e9e4c9'); pxRect(road.right-15,y+36,7,36,'#ce6a5e'); }

  // lane markers
  [road.left+113,road.left+226].forEach(x=>{ for(let y=-72+roadOffset;y<H;y+=72) pxRect(x,y,6,42,'#dfdfcb'); });
}

function drawHouse(h) {
  const leftSide = h.side < 0;
  const y = h.y;
  const wallX = leftSide ? 22 : W - 62;
  const wallColor = h.variant ? '#b9794e' : '#e5b968';
  const roofColor = h.variant ? '#d95159' : '#537fb0';
  const roofTipX = leftSide ? wallX - 22 : wallX + 62;
  const wallOuterX = leftSide ? wallX : wallX + 36;

  // Tall side elevation: footprint and foundation run along the vertical road.
  pxRect(wallX + 4, y + 8, 36, 98, '#30354b');
  pxRect(wallX, y + 4, 36, 98, wallColor);
  pxRect(wallOuterX, y + 4, 5, 98, '#7f5745');
  pxRect(wallX + 2, y + 100, 34, 7, '#c7b18a');

  // A conspicuous gable projects sideways, away from the road (mirrored per verge).
  ctx.fillStyle = '#30354b';
  ctx.beginPath();
  ctx.moveTo(wallOuterX, y);
  ctx.lineTo(roofTipX + (leftSide ? -3 : 3), y + 54);
  ctx.lineTo(wallOuterX, y + 110);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = roofColor;
  ctx.beginPath();
  ctx.moveTo(wallOuterX, y + 5);
  ctx.lineTo(roofTipX, y + 54);
  ctx.lineTo(wallOuterX, y + 105);
  ctx.closePath();
  ctx.fill();
  pxRect(leftSide ? roofTipX - 2 : wallOuterX, y + 51, 6, 7, '#f3d886');

  // Windows and door follow the long wall, making the side-on orientation unmistakable.
  pxRect(wallX + 9, y + 17, 16, 20, '#28334a');
  pxRect(wallX + 12, y + 20, 10, 14, '#9de0df');
  pxRect(wallX + 9, y + 48, 16, 20, '#28334a');
  pxRect(wallX + 12, y + 51, 10, 14, '#9de0df');
  pxRect(wallX + 8, y + 77, 20, 23, '#5a3b3b');
  pxRect(wallX + 23, y + 88, 3, 3, '#ffe29a');
}

function drawCar(x,y,w,h,color) {
  pxRect(x+10,y,w-20,h,'#24283a');
  pxRect(x+5,y+12,w-10,h-24,color);
  pxRect(x,y+22,7,h-38,'#24283a'); pxRect(x+w-7,y+22,7,h-38,'#24283a');
  pxRect(x+11,y+18,w-22,24,'#252d43'); pxRect(x+14,y+21,w-28,17,'#78b4c3');
  pxRect(x+11,y+48,w-22,17,color); pxRect(x+16,y+51,w-32,8,'#fff1d6');
  pxRect(x+8,y+h-15,10,8,'#f1d34a'); pxRect(x+w-18,y+h-15,10,8,'#f1d34a');
}

function drawTruck(t) {
  pxRect(t.x+8,t.y,t.w-16,t.h,'#30394b');
  pxRect(t.x,t.y+25,t.w,t.h-40,t.color);
  pxRect(t.x+7,t.y+32,t.w-14,25,'#cfdfdc');
  pxRect(t.x+12,t.y+35,t.w-24,15,'#6e9fa6');
  pxRect(t.x+8,t.y+t.h-18,t.w-16,10,'#b8c5b5');
  pxRect(t.x,t.y+t.h-30,8,26,'#272d3a'); pxRect(t.x+t.w-8,t.y+t.h-30,8,26,'#272d3a');
  pxRect(t.x+10,t.y+t.h-10,10,7,'#f04e54'); pxRect(t.x+t.w-20,t.y+t.h-10,10,7,'#f04e54');
}

function drawPlayer() {
  drawCar(player.x,player.y,player.w,player.h,'#ef4054');
  // headlights and windshield highlights
  pxRect(player.x+10,player.y+3,10,5,'#ffe0a3'); pxRect(player.x+player.w-20,player.y+3,10,5,'#ffe0a3');
}

function draw() {
  drawBackground();
  houses.forEach(drawHouse);
  traffic.forEach(t => t.truck ? drawTruck(t) : drawCar(t.x,t.y,t.w,t.h,t.color));
  if (state === 'playing' || state === 'gameover') drawPlayer();
}

function loop(time) {
  const dt = Math.min(40, time-lastTime || 16.67);
  lastTime = time;
  update(dt); draw();
  requestAnimationFrame(loop);
}

window.addEventListener('keydown',e=>{ if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault(); keys[e.key]=true; });
window.addEventListener('keyup',e=>{ keys[e.key]=false; });
document.getElementById('startButton').addEventListener('click',resetGame);
document.getElementById('restartButton').addEventListener('click',resetGame);
bestEl.textContent=best;
draw();
requestAnimationFrame(loop);
