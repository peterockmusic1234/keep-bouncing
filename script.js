// Pro Moni Basketball - professional-feel version
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');
const muteBtn = document.getElementById('muteBtn');
const scoreEl = document.getElementById('score');
const highscoreEl = document.getElementById('highscore');
const bgAudio = document.getElementById('bgAudio');

// Responsive canvas sizing (maintain 3:2 ratio)
function setCanvasSize() {
  const containerWidth = Math.min(window.innerWidth - 60, 900);
  canvas.style.width = containerWidth + 'px';
  canvas.style.height = Math.floor(containerWidth * 0.66) + 'px';
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.floor(containerWidth * scale);
  canvas.height = Math.floor(containerWidth * 0.66 * scale);
  ctx.setTransform(scale,0,0,scale,0,0);
}
window.addEventListener('resize', setCanvasSize);
setCanvasSize();

// Game state
let W = canvas.width, H = canvas.height;
let ball = { x: 0, y:0, r:18, vx:0, vy:0, spin:0 };
let hoop = { x:0, y:0, w:140, h:10 };
let gravity = 0.5;
let playing = false;
let score = 0;
let highscore = parseInt(localStorage.getItem('mb_high')||'0',10);

// visual params
const rimColor = '#d32f2f';
const backboardColor = '#ffffff';
const netColor = 'rgba(255,255,255,0.95)';

// prepare audio autoplay toggle state
let musicPlaying = false;
function toggleMusic(){
  if(musicPlaying){ bgAudio.pause(); muteBtn.innerText = 'Play Music'; musicPlaying=false; }
  else{ bgAudio.play().catch(()=>{}); muteBtn.innerText = 'Pause Music'; musicPlaying=true; }
}

// init sizes based on canvas display size
function resetPositions(){
  const rect = canvas.getBoundingClientRect();
  const displayW = rect.width;
  const displayH = rect.height;
  hoop.w = Math.max(120, displayW * 0.25);
  hoop.x = (displayW - hoop.w)/2;
  hoop.y = Math.max(40, displayH * 0.12);
  ball.r = Math.max(12, Math.round(displayW * 0.03));
  ball.x = displayW/2;
  ball.y = displayH - ball.r - 24;
  ball.vx = 0; ball.vy = 0; ball.spin = 0;
  W = canvas.width; H = canvas.height;
}
resetPositions();
window.addEventListener('resize', resetPositions);

// draw functions (pro-ish visuals)
function drawBackboard(cx, cy){
  ctx.fillStyle = backboardColor;
  ctx.fillRect(cx - 40, cy - 22, 82, 14);
  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.strokeRect(cx - 40, cy - 22, 82, 14);
}

function drawRim(cx, cy, w){
  ctx.beginPath();
  ctx.arc(cx, cy + 6, w/2, Math.PI, 2*Math.PI, false);
  ctx.lineWidth = 6;
  ctx.strokeStyle = rimColor;
  ctx.stroke();
}

function drawNet(cx, cy, w){
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = netColor;
  const strands = 12;
  for(let i=0;i<strands;i++){
    const sx = cx - w/2 + (i/(strands-1))*w;
    ctx.beginPath();
    ctx.moveTo(sx, cy+6);
    let sway = Math.sin((Date.now()/300) + i) * 8;
    ctx.quadraticCurveTo(cx, cy + 30 + sway, cx, cy + 46);
    ctx.stroke();
  }
}

// draw realistic ball with gradient and seams
function drawBall(){
  const rect = canvas.getBoundingClientRect();
  const scale = rect.width / (canvas.width / (window.devicePixelRatio || 1));
  // shadow
  ctx.beginPath();
  ctx.ellipse(ball.x + 6, ball.y + 8, ball.r*0.95, ball.r*0.55, 0, 0, Math.PI*2);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fill();
  ctx.closePath();
  // ball gradient
  const g = ctx.createRadialGradient(ball.x - ball.r*0.4, ball.y - ball.r*0.6, ball.r*0.1, ball.x, ball.y, ball.r);
  g.addColorStop(0, '#ffd29b');
  g.addColorStop(0.45, '#ff9a33');
  g.addColorStop(1, '#cc5a00');
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI*2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#9a4700';
  ctx.stroke();
  ctx.closePath();
  // seams
  ctx.save();
  ctx.translate(ball.x, ball.y);
  ctx.rotate(ball.spin);
  ctx.beginPath();
  ctx.strokeStyle = '#6b2d00';
  ctx.lineWidth = 2;
  ctx.moveTo(-ball.r*0.9, -ball.r*0.1);
  ctx.quadraticCurveTo(0, -ball.r*1.05, ball.r*0.9, -ball.r*0.1);
  ctx.moveTo(-ball.r*0.1, -ball.r*0.9);
  ctx.quadraticCurveTo(ball.r*0.9, 0, -ball.r*0.1, ball.r*0.9);
  ctx.stroke();
  ctx.restore();
}

// render loop
function render(){
  // clear
  ctx.clearRect(0,0,canvas.width,canvas.height);
  // draw background wood texture already in CSS; add subtle gradient overlay
  ctx.fillStyle = 'rgba(0,0,0,0)';
  ctx.fillRect(0,0,canvas.width,canvas.height);

  const rect = canvas.getBoundingClientRect();
  const displayW = rect.width;
  const displayH = rect.height;

  // draw hoop
  const cx = hoop.x + hoop.w/2;
  drawBackboard(cx, hoop.y);
  drawRim(cx, hoop.y, hoop.w);
  drawNet(cx, hoop.y, hoop.w);

  // ball
  drawBall();

  // HUD
  scoreEl.innerText = 'Score: ' + score;
  highscoreEl.innerText = 'High: ' + highscore;
}

// physics and state
function step(){
  if(playing){
    ball.vy += gravity;
    ball.x += ball.vx;
    ball.y += ball.vy;
    ball.spin += 0.12 * (ball.vx||1);

    // scoring detection: passing upwards through rim area
    const rect = canvas.getBoundingClientRect();
    const rimTop = hoop.y + 6;
    const displayW = rect.width;
    // map ball coords to display coords for detection
    const bx = ball.x;
    const by = ball.y;
    if(by - ball.r < rimTop && by - ball.r > rimTop - 20 && bx > hoop.x && bx < hoop.x + hoop.w && ball.vy < 0){
      score++;
      if(score > highscore){ highscore = score; localStorage.setItem('mb_high', highscore); }
      // small bounce effect
      ball.vy = 4;
      // confetti spawn (basic)
      spawnConfetti(bx, by);
    }

    // floor / out-of-bounds reset
    const rectH = canvas.getBoundingClientRect().height;
    if(ball.y - ball.r > rectH + 40){
      // reset ball near bottom for next round
      resetBall();
    }
  }

  render();
  requestAnimationFrame(step);
}

// input: click/touch to shoot — direction based on gesture
let pointer = {active:false, sx:0, sy:0, ex:0, ey:0};
canvas.addEventListener('pointerdown', (e)=>{
  const rect = canvas.getBoundingClientRect();
  pointer.active = true;
  pointer.sx = e.clientX - rect.left;
  pointer.sy = e.clientY - rect.top;
});
canvas.addEventListener('pointerup', (e)=>{
  if(!pointer.active) return;
  const rect = canvas.getBoundingClientRect();
  pointer.ex = e.clientX - rect.left;
  pointer.ey = e.clientY - rect.top;
  pointer.active = false;
  // when user releases, compute force and direction
  if(!playing) return;
  const dx = pointer.ex - pointer.sx;
  const dy = pointer.ey - pointer.sy;
  // if tap (small movement) give upward shot
  const dist = Math.sqrt(dx*dx + dy*dy);
  let power = Math.min(18, Math.max(6, 10 + (dist/20)));
  const angle = Math.atan2(dy, dx);
  // set velocity toward release but invert Y because canvas Y grows downwards
  ball.vx = Math.cos(angle) * power * 0.7;
  ball.vy = Math.sin(angle) * power * 0.7 - 8;
});

function resetBall(){
  const rect = canvas.getBoundingClientRect();
  ball.x = rect.width/2;
  ball.y = rect.height - (ball.r*2) - 12;
  ball.vx = 0; ball.vy = 0; ball.spin = 0;
  playing = false;
}

// restart/start
startBtn.addEventListener('click', ()=>{
  playing = true;
  score = 0;
  resetBall();
  ball.vy = -6;
});
restartBtn.addEventListener('click', ()=>{
  playing = true;
  score = 0;
  resetBall();
});
muteBtn.addEventListener('click', toggleMusic);

// basic confetti particles
let confetti = [];
function spawnConfetti(x,y){
  for(let i=0;i<20;i++){
    confetti.push({x:x + (Math.random()-0.5)*30, y:y + (Math.random()-0.5)*20, vx:(Math.random()-0.5)*6, vy:(Math.random()*-6)-2, life:60, color: ['#ff4d4f','#ffd166','#6ae1ff','#9b5cff'][Math.floor(Math.random()*4)] });
  }
}
function drawConfetti(){
  for(let i=confetti.length-1;i>=0;i--){
    const p = confetti[i];
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, 4, 8);
    p.x += p.vx; p.y += p.vy; p.vy += 0.25; p.life--;
    if(p.life<=0) confetti.splice(i,1);
  }
}

// integrate confetti into render
const originalRender = render;
render = function(){
  originalRender();
  drawConfetti();
};

// initialize
resetBall();
step();
