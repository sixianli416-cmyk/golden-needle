/* ==========================================================================
   Golden Needle: needle and thread (custom jQuery code, part 2)
   --------------------------------------------------------------------------
   Loaded on every page, right after js/main.js. Everything in this file is
   "sewn" on <canvas> elements that jQuery creates.

   CONTENTS
     0. Shared helpers ...... silk colors, shading, drawing one stitch or a thread
     1. Needle cursor ....... every page: the mouse pointer becomes a threaded
                              needle. The thread swings as you move, a ring
                              shows what can be clicked, and every click leaves
                              a cross-stitch that fades. A switch in the footer
                              turns it off.
     2. Embroidery hoop ..... Learning Center: sew on silk with four stitches and
                              five silks. "Show me" sews a plum blossom, then
                              Undo, Clear and Save image.

   jQUERY TECHNIQUES USED HERE
     Ready event ......... $(document).ready(function () { ... })
     Selectors ........... $('#tryStitch'), $('.footer-bottom'), $(event.target).closest(...)
     Effects ............. fadeIn() / fadeOut() (hints, tips, clearing the hoop);
                           animate() counts 0 -> 1 to sew the "Show me" flower
     Dynamic content ..... the canvases, the hoop's controls and the footer switch
                           are built with .html(), .append() and .appendTo()
     Dynamic styling ..... .css() (canvas sizes, silk colors), .addClass(),
                           .removeClass(), .toggleClass()
     Events .............. .on() with pointer events, event delegation, and a
                           custom 'threadcolor' event shared by the hoop and the needle
   ========================================================================== */

$(document).ready(function () {
  'use strict';

  /* ========================================================================
     0. SHARED HELPERS
     ======================================================================== */

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Silks to sew with. Like the photographs, these are content colors,
  // not part of the three-color interface palette.
  var SILKS = [
    { name: 'Cinnabar', color: '#B23A26' },
    { name: 'Peony', color: '#D2678A' },
    { name: 'Gold', color: '#C99A2E' },
    { name: 'Jade', color: '#3C8C6C' },
    { name: 'Indigo', color: '#34508A' }
  ];
  var GOLD_CORD = '#CFA530'; // metal-wrapped thread, for couching

  // Small choices are remembered between pages. Storage can be switched off,
  // so both helpers quietly do nothing if it is not available.
  function loadSetting(key, fallback) {
    try {
      return window.localStorage.getItem(key) || fallback;
    } catch {
      return fallback;
    }
  }
  function saveSetting(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // storage is blocked: the choice is simply not remembered
    }
  }

  // The visitor's silk: shared by the needle's thread and the hoop
  var threadColor = loadSetting('gn-thread', SILKS[0].color);
  if (!SILKS.some(function (silk) { return silk.color === threadColor; })) {
    threadColor = SILKS[0].color;
  }

  // A lighter (amount > 0) or darker (amount < 0) version of a #rrggbb color
  function shade(hex, amount) {
    var n = parseInt(hex.slice(1), 16);
    var target = amount < 0 ? 0 : 255;
    var share = Math.abs(amount);
    var mix = function (value) {
      return Math.round(value + (target - value) * share);
    };
    return 'rgb(' + mix((n >> 16) & 255) + ', ' + mix((n >> 8) & 255) + ', ' + mix(n & 255) + ')';
  }

  function strokeLine(ctx, x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // One stitch: a short length of silk with a soft shadow under it and a
  // sheen along its top. shine (0 to 1) lightens or darkens the silk, the way
  // light catches stitches that lie in different directions.
  function drawStitch(ctx, x1, y1, x2, y2, color, width, shine) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    var length = Math.sqrt(dx * dx + dy * dy) || 1;
    var nx = -dy / length;
    var ny = dx / length;
    if (ny > 0) { // the sheen sits on the side facing the light (up)
      nx = -nx;
      ny = -ny;
    }

    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(30, 39, 56, 0.26)';
    ctx.lineWidth = width * 1.15;
    strokeLine(ctx, x1 + width * 0.25, y1 + width * 0.35, x2 + width * 0.25, y2 + width * 0.35);

    ctx.strokeStyle = shade(color, (shine - 0.5) * 0.5);
    ctx.lineWidth = width;
    strokeLine(ctx, x1, y1, x2, y2);

    ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.16 + shine * 0.34) + ')';
    ctx.lineWidth = width * 0.32;
    strokeLine(ctx, x1 + nx * width * 0.2, y1 + ny * width * 0.2, x2 + nx * width * 0.2, y2 + ny * width * 0.2);
  }

  // A smooth curve through a chain of points (used for the needle's thread)
  function traceCurve(ctx, points, ox, oy) {
    ctx.beginPath();
    ctx.moveTo(points[0].x + ox, points[0].y + oy);
    for (var i = 1; i < points.length - 1; i++) {
      var midX = (points[i].x + points[i + 1].x) / 2;
      var midY = (points[i].y + points[i + 1].y) / 2;
      ctx.quadraticCurveTo(points[i].x + ox, points[i].y + oy, midX + ox, midY + oy);
    }
    var last = points[points.length - 1];
    ctx.lineTo(last.x + ox, last.y + oy);
  }

  // A length of silk thread: shadow, color, then a thin sheen
  function drawThread(ctx, points, color, width) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    traceCurve(ctx, points, 0.8, 1.2);
    ctx.strokeStyle = 'rgba(30, 39, 56, 0.2)';
    ctx.lineWidth = width + 0.6;
    ctx.stroke();
    traceCurve(ctx, points, 0, 0);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
    traceCurve(ctx, points, -0.35, -0.35);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.lineWidth = width * 0.35;
    ctx.stroke();
  }

  /* ========================================================================
     1. NEEDLE CURSOR (every page; only for a mouse or trackpad)
     ======================================================================== */
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var forcedColors = window.matchMedia('(forced-colors: active)').matches; // high-contrast mode keeps the system pointer

  if (finePointer && !forcedColors) {
    var NEEDLE_LENGTH = 30;   // px from the point to the end of the needle
    var REST_ANGLE = 0.95;    // radians: point up-left, like an ordinary arrow pointer
    var SEGMENTS = 18;        // the thread is a chain of points...
    var SEGMENT_LENGTH = 4.6; // ...about 80 px long
    var TAIL_SEGMENTS = 4;    // the short end that hangs out of the other side of the eye
    var TAIL_LENGTH = 3;
    var GRAVITY = 0.3;
    var DAMPING = 0.965;
    var STEP = 1000 / 60;     // the thread moves in steps of 1/60 s on any screen
    var MARK_LIFE = 1200;     // ms a click's cross-stitch stays on the page
    var TEXT_FIELDS = 'input[type="text"], input[type="email"], input[type="number"], input[type="search"], ' +
      'input[type="tel"], input[type="url"], input[type="password"], textarea, [contenteditable="true"]';
    var CLICKABLE = 'a, button, label, summary, select, [role="button"], [role="tab"], [data-bs-toggle], .form-check-input';

    var $root = $('html');
    var $needle = $('<canvas class="needle-cursor" aria-hidden="true"></canvas>').appendTo('body');
    var ctx = $needle[0].getContext('2d');
    var dpr = 1;
    var viewWidth = 0;
    var viewHeight = 0;
    var needleOn = loadSetting('gn-needle', 'on') === 'on';

    var pointer = { x: 0, y: 0, seen: false, inside: false, down: false, overText: false, overClickable: false };
    var angle = REST_ANGLE;
    var lastX = 0;
    var speedX = 0;
    var press = 0;   // 0 to 1: the needle dips into the fabric while the button is down
    var ring = 0;    // 0 to 1: the ring that marks something clickable
    var alpha = 0;   // 0 to 1: the whole needle fades in and out
    var thread = [];
    var tail = [];
    var marks = [];
    var motion = 0;
    var running = false;
    var lastFrame = 0;
    var leftover = 0;
    var lastMove = 0;

    var needleLength = function () {
      return NEEDLE_LENGTH * (1 - press * 0.18);
    };

    // The eye of the needle, where the thread comes out
    var eyePoint = function () {
      var distance = needleLength() - 4.9;
      return { x: pointer.x + Math.cos(angle) * distance, y: pointer.y + Math.sin(angle) * distance };
    };

    // Lay a chain straight down from the eye (at the start, and after a jump)
    var hangStraight = function (chain, count, length) {
      var eye = eyePoint();
      chain.length = 0;
      for (var i = 0; i < count; i++) {
        chain.push({ x: eye.x, y: eye.y + i * length, px: eye.x, py: eye.y + i * length });
      }
    };

    // One step of the thread: each point keeps its speed and falls a little
    // ("Verlet" physics), then every link is pulled back to its length.
    var stepChain = function (chain, length) {
      var eye = eyePoint();
      var energy = 0;
      var i;
      chain[0].x = chain[0].px = eye.x;
      chain[0].y = chain[0].py = eye.y;

      for (i = 1; i < chain.length; i++) {
        var p = chain[i];
        var vx = (p.x - p.px) * DAMPING;
        var vy = (p.y - p.py) * DAMPING;
        p.px = p.x;
        p.py = p.y;
        p.x += vx;
        p.y += vy + GRAVITY;
        energy += Math.abs(vx) + Math.abs(vy);
      }

      for (var pass = 0; pass < 8; pass++) {
        for (i = 0; i < chain.length - 1; i++) {
          var a = chain[i];
          var b = chain[i + 1];
          var dx = b.x - a.x;
          var dy = b.y - a.y;
          var distance = Math.sqrt(dx * dx + dy * dy) || 0.001;
          var pull = (distance - length) / distance;
          if (i === 0) { // the first point is held by the eye
            b.x -= dx * pull;
            b.y -= dy * pull;
          } else {
            a.x += dx * pull * 0.5;
            a.y += dy * pull * 0.5;
            b.x -= dx * pull * 0.5;
            b.y -= dy * pull * 0.5;
          }
        }
      }

      // Thread does not stretch: after a fast flick of the mouse, each point is
      // dragged to within one link of the point before it ("follow the leader").
      // Its previous position moves too, so the drag does not become a wild swing.
      for (i = 1; i < chain.length; i++) {
        var lead = chain[i - 1];
        var point = chain[i];
        var fx = point.x - lead.x;
        var fy = point.y - lead.y;
        var gap = Math.sqrt(fx * fx + fy * fy);
        if (gap > length) {
          var newX = lead.x + (fx * length) / gap;
          var newY = lead.y + (fy * length) / gap;
          point.px += (newX - point.x) * 0.85;
          point.py += (newY - point.y) * 0.85;
          point.x = newX;
          point.y = newY;
        }
      }
      return energy;
    };

    var isVisible = function () {
      return needleOn && pointer.seen && pointer.inside && !pointer.overText;
    };

    var update = function () {
      // Moving sideways tilts the needle a little, as if the thread pulls on it
      speedX = speedX * 0.8 + (pointer.x - lastX) * 0.2;
      lastX = pointer.x;
      var targetAngle = REST_ANGLE + Math.max(-0.5, Math.min(0.5, speedX * 0.05));
      angle += (targetAngle - angle) * 0.2;

      alpha += ((isVisible() ? 1 : 0) - alpha) * 0.25;
      press += ((pointer.down ? 1 : 0) - press) * 0.35;
      ring += ((pointer.overClickable ? 1 : 0) - ring) * 0.25;

      if (reduceMotion) { // no swinging: the thread simply hangs from the eye
        hangStraight(thread, SEGMENTS, SEGMENT_LENGTH);
        hangStraight(tail, TAIL_SEGMENTS, TAIL_LENGTH);
        motion = 0;
      } else {
        motion = stepChain(thread, SEGMENT_LENGTH) + stepChain(tail, TAIL_LENGTH);
      }
    };

    var drawNeedle = function () {
      var length = needleLength();
      var width = 3.4;

      ctx.save();
      ctx.translate(pointer.x, pointer.y);
      ctx.rotate(angle);

      // steel body: the point at (0, 0), the rounded end at the far side
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(length * 0.45, -width / 2, length - width / 2, -width / 2);
      ctx.arc(length - width / 2, 0, width / 2, -Math.PI / 2, Math.PI / 2);
      ctx.quadraticCurveTo(length * 0.45, width / 2, 0, 0);
      ctx.closePath();

      var steel = ctx.createLinearGradient(0, -width / 2, 0, width / 2);
      steel.addColorStop(0, '#7d8693');
      steel.addColorStop(0.3, '#f4f6f8');
      steel.addColorStop(0.55, '#c2c8d0');
      steel.addColorStop(1, '#5f6874');
      ctx.shadowColor = 'rgba(30, 39, 56, 0.35)';
      ctx.shadowBlur = 3 * dpr;          // shadows are measured in device pixels
      ctx.shadowOffsetX = 1 * dpr;
      ctx.shadowOffsetY = 1.6 * dpr;
      ctx.fillStyle = steel;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 0.6;
      ctx.strokeStyle = 'rgba(30, 39, 56, 0.9)'; // a dark edge, so the needle shows on pale silk too
      ctx.stroke();

      // the eye
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = 'rgba(30, 39, 56, 0.95)';
      strokeLine(ctx, length - 7.2, 0, length - 2.6, 0);
      ctx.restore();
    };

    var render = function (now) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewWidth, viewHeight);

      // Cross-stitches left by clicks. They are stored in page coordinates,
      // so they scroll with the page while they fade.
      marks = marks.filter(function (mark) { return needleOn && now - mark.time < MARK_LIFE; });
      marks.forEach(function (mark) {
        var age = (now - mark.time) / MARK_LIFE;
        var size = 4.5 * (1 - age * 0.25);
        var x = mark.x - window.scrollX;
        var y = mark.y - window.scrollY;
        ctx.globalAlpha = 1 - age;
        drawStitch(ctx, x - size, y - size, x + size, y + size, mark.color, 1.8, 0.45);
        drawStitch(ctx, x + size, y - size, x - size, y + size, mark.color, 1.8, 0.7);
      });
      ctx.globalAlpha = 1;

      if (alpha < 0.01) {
        return;
      }

      ctx.globalAlpha = alpha;
      drawThread(ctx, tail, threadColor, 1.4); // the short end, behind the needle

      if (ring > 0.02) { // "this can be clicked"
        ctx.globalAlpha = alpha * ring * 0.9;
        ctx.beginPath();
        ctx.arc(pointer.x, pointer.y, 3 + 8 * ring, 0, Math.PI * 2);
        ctx.strokeStyle = threadColor;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.globalAlpha = alpha;
      }

      drawNeedle();
      drawThread(ctx, thread, threadColor, 1.7); // the long end leaves through the eye

      var end = thread[thread.length - 1];       // a small knot at the end of the thread
      ctx.beginPath();
      ctx.arc(end.x, end.y, 1.6, 0, Math.PI * 2);
      ctx.fillStyle = shade(threadColor, -0.2);
      ctx.fill();
      ctx.globalAlpha = 1;
    };

    // Keep animating while anything is still moving; otherwise rest (saves battery)
    var keepGoing = function (now) {
      return marks.length > 0 || motion > 0.05 || now - lastMove < 400 ||
        Math.abs((isVisible() ? 1 : 0) - alpha) > 0.01 ||
        Math.abs((pointer.down ? 1 : 0) - press) > 0.01 ||
        Math.abs((pointer.overClickable ? 1 : 0) - ring) > 0.01 ||
        Math.abs(angle - REST_ANGLE) > 0.002;
    };

    var frame = function (now) {
      try {
        var elapsed = lastFrame ? Math.min(100, now - lastFrame) : STEP;
        lastFrame = now;
        leftover += elapsed;
        for (var steps = 0; leftover >= STEP && steps < 5; steps++) {
          update();
          leftover -= STEP;
        }
        render(now);

        if (keepGoing(now)) {
          window.requestAnimationFrame(frame);
        } else {
          running = false;
          lastFrame = 0;
          leftover = 0;
        }
      } catch {
        // Never leave a visitor without a pointer: fall back to the system one
        running = false;
        $root.removeClass('has-needle');
        $needle.remove();
      }
    };

    var wake = function () {
      if (!running) {
        running = true;
        window.requestAnimationFrame(frame);
      }
    };

    // The canvas covers the window; its pixels match the screen for sharp lines
    var sizeCanvas = function () {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      viewWidth = document.documentElement.clientWidth;
      viewHeight = window.innerHeight;
      $needle
        .attr({ width: Math.round(viewWidth * dpr), height: Math.round(viewHeight * dpr) })
        .css({ width: viewWidth + 'px', height: viewHeight + 'px' });
      wake();
    };

    // Dynamic content: an on/off switch for the needle, added to the footer
    var $switch = $('<button type="button" class="cursor-toggle" aria-pressed="false">Needle cursor</button>')
      .appendTo('.footer-bottom');

    // The system pointer is hidden only once the needle is really being drawn
    var applySetting = function () {
      if (!needleOn) {
        marks = []; // switched off: no stitches left behind either
      }
      $root.toggleClass('has-needle', needleOn && pointer.seen);
      $switch.attr('aria-pressed', needleOn ? 'true' : 'false');
      wake();
    };

    $switch.on('click', function () {
      needleOn = !needleOn;
      saveSetting('gn-needle', needleOn ? 'on' : 'off');
      applySetting();
    });

    $(document)
      .on('pointermove', function (event) {
        if (event.pointerType === 'touch') { // fingers get no needle
          pointer.inside = false;
          wake();
          return;
        }
        var jumped = !pointer.seen || !pointer.inside;
        pointer.x = event.clientX;
        pointer.y = event.clientY;
        pointer.inside = true;
        if (!pointer.seen) {
          pointer.seen = true;
          applySetting();
        }
        if (jumped) { // arriving from outside the window: start with the thread at rest
          lastX = pointer.x;
          speedX = 0;
          hangStraight(thread, SEGMENTS, SEGMENT_LENGTH);
          hangStraight(tail, TAIL_SEGMENTS, TAIL_LENGTH);
        }
        lastMove = window.performance.now();
        wake();
      })
      .on('pointerover', function (event) {
        var $target = $(event.target);
        pointer.overText = $target.is(TEXT_FIELDS); // text fields keep the I-beam for typing
        pointer.overClickable = !pointer.overText && $target.closest(CLICKABLE).length > 0;
        wake();
      })
      .on('pointerdown', function (event) {
        if (event.pointerType === 'touch' || event.button !== 0) {
          return;
        }
        pointer.down = true;
        // A click leaves a small cross-stitch (but not in text fields or the hoop, which sews its own)
        if (needleOn && !pointer.overText && !reduceMotion && !$(event.target).closest('.hoop').length) {
          marks.push({ x: event.pageX, y: event.pageY, time: window.performance.now(), color: threadColor });
        }
        wake();
      })
      .on('pointerup pointercancel', function () {
        pointer.down = false;
        wake();
      })
      .on('pointerout', function (event) {
        // no element to move to means the pointer has left the window
        if (!event.originalEvent.relatedTarget && !pointer.down) {
          pointer.inside = false;
          wake();
        }
      })
      .on('threadcolor', function (event, color) { // sent by the hoop (section 2)
        threadColor = color;
        wake();
      });

    $(window).on('resize', sizeCanvas);
    hangStraight(thread, SEGMENTS, SEGMENT_LENGTH);
    hangStraight(tail, TAIL_SEGMENTS, TAIL_LENGTH);
    sizeCanvas();
    applySetting();
  }

  /* ========================================================================
     2. EMBROIDERY HOOP (Learning Center)
     ======================================================================== */
  var $tryStitch = $('#tryStitch');

  if ($tryStitch.length) {
    var PAD = 500;      // the hoop is drawn in its own 500 x 500 units, at any size on screen
    var LIGHT = -0.8;   // radians: light falls from the upper left
    var STITCHES = {
      satin: {
        name: 'Satin stitch', note: 'ping zhen', spacing: [2.4],
        tip: 'Long stitches laid side by side. Curve your line and watch the shine change with the direction of the silk.'
      },
      couching: {
        name: 'Couching', note: 'pan jin', spacing: [3],
        tip: 'Gold thread is too stiff to pull through silk, so it lies on top and tiny stitches in your silk hold it down.'
      },
      seed: {
        name: 'Seed knots', note: 'da zi', spacing: [4.6],
        tip: 'Tiny knots packed together to build texture, like the heart of a flower.'
      },
      running: {
        name: 'Running stitch', note: 'first stitch', spacing: [11, 6],
        tip: 'The simplest stitch of all: in and out along a line. Every apprentice starts here.'
      }
    };

    // Dynamic content: the controls and the hoop are written with .html() ...
    $tryStitch.html(
      '<div class="row g-4 align-items-center">' +
        '<div class="col-lg-5">' +
          '<p class="eyebrow">Your turn</p>' +
          '<h3 class="try-title">Sew on silk</h3>' +
          '<p class="try-intro">Pick a stitch and a silk, then drag across the hoop. No mouse at hand? Press “Show me”.</p>' +
          '<div class="stitch-picker" role="group" aria-label="Stitch"></div>' +
          '<p class="stitch-tip"></p>' +
          '<div class="silk-picker" role="group" aria-label="Silk color"><span class="picker-label">Silk</span></div>' +
          '<p class="stitch-count"></p>' +
          '<div class="hoop-actions">' +
            '<button type="button" class="btn btn-cinnabar" data-action="show">Show me</button>' +
            '<button type="button" class="btn btn-outline-ink" data-action="undo">Undo</button>' +
            '<button type="button" class="btn btn-outline-ink" data-action="clear">Clear</button>' +
            '<button type="button" class="btn btn-outline-ink" data-action="save">Save image</button>' +
          '</div>' +
        '</div>' +
        '<div class="col-lg-7">' +
          '<div class="hoop">' +
            '<div class="hoop-fabric">' +
              '<canvas class="hoop-canvas" role="img" aria-label="Embroidery hoop with silk stretched in it. Drag across it to sew, or press Show me."></canvas>' +
              '<p class="hoop-hint" aria-hidden="true">Drag here to sew</p>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );

    var $picker = $tryStitch.find('.stitch-picker');
    var $silks = $tryStitch.find('.silk-picker');
    var $tip = $tryStitch.find('.stitch-tip');
    var $count = $tryStitch.find('.stitch-count');
    var $actions = $tryStitch.find('.hoop-actions button');
    var $canvas = $tryStitch.find('.hoop-canvas');
    var $hint = $tryStitch.find('.hoop-hint');
    var canvas = $canvas[0];
    var pad = canvas.getContext('2d');

    // ... then one button per stitch and one swatch per silk are added with .append()
    $.each(STITCHES, function (key, stitch) {
      $picker.append(
        '<button type="button" class="stitch-choice" data-stitch="' + key + '" aria-pressed="false">' +
          '<span class="stitch-choice-name">' + stitch.name + '</span>' +
          '<span class="stitch-choice-note">' + stitch.note + '</span>' +
        '</button>'
      );
    });
    $.each(SILKS, function (index, silk) {
      $('<button type="button" class="silk-swatch" aria-pressed="false"></button>')
        .attr({ 'data-color': silk.color, 'aria-label': silk.name + ' silk', title: silk.name })
        .css('--silk-color', silk.color) // dynamic styling: a CSS custom property per swatch
        .appendTo($silks);
    });

    var stitchType = 'satin';
    var strokes = [];        // everything sewn so far, one entry per drag (for Undo)
    var current = null;      // the drag in progress
    var drawing = false;
    var sewingSample = false;
    var padScale = 1;

    /* ---------- 2a. The silk ---------- */
    var paintFabric = function () {
      pad.fillStyle = '#F7EFE1';
      pad.fillRect(0, 0, PAD, PAD);

      var sheen = pad.createLinearGradient(0, 0, PAD, PAD); // light across stretched silk
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.6)');
      sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
      sheen.addColorStop(0.7, 'rgba(255, 255, 255, 0.2)');
      sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
      pad.fillStyle = sheen;
      pad.fillRect(0, 0, PAD, PAD);

      pad.strokeStyle = 'rgba(120, 98, 64, 0.07)'; // the weave: fine warp and weft
      pad.lineWidth = 0.5;
      pad.beginPath();
      for (var i = 1.5; i < PAD; i += 3) {
        pad.moveTo(i, 0);
        pad.lineTo(i, PAD);
        pad.moveTo(0, i);
        pad.lineTo(PAD, i);
      }
      pad.stroke();

      var edge = pad.createRadialGradient(PAD / 2, PAD / 2, PAD * 0.32, PAD / 2, PAD / 2, PAD / 2);
      edge.addColorStop(0, 'rgba(30, 39, 56, 0)'); // the silk dips slightly toward the hoop
      edge.addColorStop(1, 'rgba(30, 39, 56, 0.16)');
      pad.fillStyle = edge;
      pad.fillRect(0, 0, PAD, PAD);
    };

    /* ---------- 2b. Drawing what has been sewn ---------- */
    var drawCord = function (piece) { // a short piece of couched gold
      var twist = Math.atan2(piece.y2 - piece.y1, piece.x2 - piece.x1) + 0.9;
      var midX = (piece.x1 + piece.x2) / 2;
      var midY = (piece.y1 + piece.y2) / 2;
      pad.lineCap = 'round';
      pad.strokeStyle = '#8A6714';
      pad.lineWidth = 4.8;
      strokeLine(pad, piece.x1, piece.y1, piece.x2, piece.y2);
      pad.strokeStyle = GOLD_CORD;
      pad.lineWidth = 3.8;
      strokeLine(pad, piece.x1, piece.y1, piece.x2, piece.y2);
      pad.strokeStyle = 'rgba(110, 78, 8, 0.6)'; // the twist of the metal thread
      pad.lineWidth = 0.8;
      strokeLine(pad, midX - Math.cos(twist) * 1.9, midY - Math.sin(twist) * 1.9, midX + Math.cos(twist) * 1.9, midY + Math.sin(twist) * 1.9);
      pad.strokeStyle = 'rgba(255, 244, 200, 0.75)'; // glint
      pad.lineWidth = 1;
      strokeLine(pad, piece.x1 - 0.6, piece.y1 - 0.8, piece.x2 - 0.6, piece.y2 - 0.8);
    };

    var drawKnot = function (knot) { // a raised seed knot
      pad.beginPath();
      pad.arc(knot.x + 0.6, knot.y + 0.8, knot.r, 0, Math.PI * 2);
      pad.fillStyle = 'rgba(30, 39, 56, 0.3)';
      pad.fill();
      var bead = pad.createRadialGradient(knot.x - knot.r * 0.35, knot.y - knot.r * 0.4, knot.r * 0.1, knot.x, knot.y, knot.r);
      bead.addColorStop(0, shade(knot.color, 0.45));
      bead.addColorStop(0.5, knot.color);
      bead.addColorStop(1, shade(knot.color, -0.3));
      pad.beginPath();
      pad.arc(knot.x, knot.y, knot.r, 0, Math.PI * 2);
      pad.fillStyle = bead;
      pad.fill();
    };

    var drawItem = function (item) {
      if (item.kind === 'stitch') {
        drawStitch(pad, item.x1, item.y1, item.x2, item.y2, item.color, item.width, item.shine);
      } else if (item.kind === 'cord') {
        drawCord(item);
      } else {
        drawKnot(item);
      }
    };

    // Clear the canvas and draw the silk and every stroke again (after Undo, Clear or a resize)
    var repaint = function () {
      canvas.width = canvas.width; // resets the canvas and all its settings
      pad.setTransform(padScale, 0, 0, padScale, 0, 0);
      pad.beginPath();
      pad.arc(PAD / 2, PAD / 2, PAD / 2, 0, Math.PI * 2);
      pad.clip(); // sew only inside the hoop
      paintFabric();
      strokes.forEach(function (stroke) {
        stroke.items.forEach(drawItem);
      });
    };

    var sizePad = function () {
      var cssSize = $canvas.width();
      var ratio = Math.min(window.devicePixelRatio || 1, 2);
      var pixels = Math.round(cssSize * ratio);
      if (!cssSize || canvas.width === pixels) {
        return;
      }
      $canvas.attr({ width: pixels, height: pixels });
      padScale = pixels / PAD;
      repaint();
    };

    /* ---------- 2c. Turning a drag into stitches ---------- */
    // A Walker follows the pointer and calls onPoint every few units along the
    // line (the spacing can alternate, e.g. 11 then 6 for a running stitch).
    var Walker = function (spacing, onPoint) {
      this.spacing = spacing;
      this.onPoint = onPoint;
      this.last = null;
      this.need = spacing[0];
      this.index = 0;
    };
    Walker.prototype.start = function (point) {
      this.last = point;
      this.onPoint(point, 0, null);
    };
    Walker.prototype.to = function (point) {
      var from = this.last;
      var dx = point.x - from.x;
      var dy = point.y - from.y;
      var distance = Math.sqrt(dx * dx + dy * dy);
      if (!distance) {
        return;
      }
      var direction = Math.atan2(dy, dx);
      var used = 0;
      while (distance - used >= this.need) {
        used += this.need;
        this.index += 1;
        this.onPoint({ x: from.x + (dx * used) / distance, y: from.y + (dy * used) / distance }, this.index, direction);
        this.need = this.spacing[this.index % this.spacing.length];
      }
      this.need -= distance - used;
      this.last = point;
    };

    var makeStitch = function (x1, y1, x2, y2, color, width, shine) {
      return { kind: 'stitch', x1: x1, y1: y1, x2: x2, y2: y2, color: color, width: width, shine: shine };
    };

    // What each kind of stitch does at every point the Walker reaches
    var makeSewer = function (stroke) {
      var up = null;        // running stitch: where the needle last came up through the silk
      var lastGold = null;  // couching: the end of the gold laid so far
      var tack = null;      // couching: a tacking stitch, drawn once the next piece of gold is down

      var add = function (item) {
        stroke.items.push(item);
        if (item.kind !== 'cord') {
          stroke.count += 1;
        }
        drawItem(item);
      };

      return {
        point: function (q, index, direction) {
          if (stroke.type === 'running') {
            if (index % 2 === 0) {
              up = q;
            } else if (up) {
              add(makeStitch(up.x, up.y, q.x, q.y, stroke.color, 2.6, 0.55));
            }
          } else if (stroke.type === 'satin') {
            if (direction === null) {
              return;
            }
            var across = direction + Math.PI / 2 - 0.35; // across the line, slightly slanted
            var hx = Math.cos(across) * 7.5;
            var hy = Math.sin(across) * 7.5;
            add(makeStitch(q.x - hx, q.y - hy, q.x + hx, q.y + hy, stroke.color, 2.3,
              0.5 + 0.5 * Math.cos(2 * (across - LIGHT))));
          } else if (stroke.type === 'couching') {
            if (lastGold) {
              add({ kind: 'cord', x1: lastGold.x, y1: lastGold.y, x2: q.x, y2: q.y });
            }
            if (tack) {
              add(tack);
              tack = null;
            }
            if (index > 0 && index % 4 === 0 && direction !== null) {
              var tx = Math.cos(direction + Math.PI / 2) * 4.4;
              var ty = Math.sin(direction + Math.PI / 2) * 4.4;
              tack = makeStitch(q.x - tx, q.y - ty, q.x + tx, q.y + ty, stroke.color, 1.3, 0.6);
            }
            lastGold = q;
          } else { // seed knots, scattered a little around the line
            var spin = Math.random() * Math.PI * 2;
            var offset = Math.random() * 4;
            add({ kind: 'knot', x: q.x + Math.cos(spin) * offset, y: q.y + Math.sin(spin) * offset,
              r: 2.1 + Math.random() * 0.6, color: stroke.color });
          }
        },
        end: function () {
          if (tack) {
            add(tack);
            tack = null;
          }
        }
      };
    };

    var beginStroke = function (point, type, color) {
      var stroke = { type: type, color: color, items: [], count: 0 };
      stroke.sewer = makeSewer(stroke);
      stroke.walker = new Walker(STITCHES[type].spacing, stroke.sewer.point);
      strokes.push(stroke);
      stroke.walker.start(point);
      $hint.stop(true, true).fadeOut(250); // effect: the hint gets out of the way
      return stroke;
    };

    var finishStroke = function (stroke) {
      stroke.sewer.end();
      if (!stroke.items.length) {
        strokes.splice(strokes.indexOf(stroke), 1);
      }
      showCount();
    };

    var showCount = function () {
      var total = 0;
      strokes.forEach(function (stroke) { total += stroke.count; });
      $count.html('<strong>' + total.toLocaleString('en-US') + '</strong> ' + (total === 1 ? 'stitch' : 'stitches'));
    };

    // Pointer position in hoop units
    var toPad = function (clientX, clientY) {
      var rect = canvas.getBoundingClientRect();
      return { x: ((clientX - rect.left) / rect.width) * PAD, y: ((clientY - rect.top) / rect.height) * PAD };
    };

    // Pointer events work for a mouse, a pen or a finger
    $canvas
      .on('pointerdown', function (event) {
        if (sewingSample || event.button !== 0) {
          return;
        }
        try {
          canvas.setPointerCapture(event.pointerId); // keep sewing even if the pointer leaves the hoop
        } catch {
          // the pointer is already gone (or the browser refuses): sew without capturing it
        }
        drawing = true;
        current = beginStroke(toPad(event.clientX, event.clientY), stitchType, threadColor);
        showCount();
      })
      .on('pointermove', function (event) {
        if (!drawing) {
          return;
        }
        // Fast drags arrive as several points at once; using all of them keeps lines smooth
        var original = event.originalEvent;
        var moves = original.getCoalescedEvents ? original.getCoalescedEvents() : [];
        if (!moves.length) {
          moves = [original];
        }
        $.each(moves, function (index, move) {
          current.walker.to(toPad(move.clientX, move.clientY));
        });
        showCount();
      })
      .on('pointerup pointercancel lostpointercapture', function () {
        if (!drawing) {
          return;
        }
        drawing = false;
        finishStroke(current);
        current = null;
      });

    /* ---------- 2d. Choosing a stitch and a silk ---------- */
    var chooseStitch = function (type, animate) {
      stitchType = type;
      $picker.find('.stitch-choice')
        .removeClass('is-active').attr('aria-pressed', 'false')
        .filter('[data-stitch="' + type + '"]').addClass('is-active').attr('aria-pressed', 'true');

      var tipHtml = '<strong>' + STITCHES[type].name + ':</strong> ' + STITCHES[type].tip;
      if (animate) { // effects + dynamic content: the explanation fades out, changes, fades back
        $tip.stop(true, true).fadeOut(120, function () {
          $tip.html(tipHtml).fadeIn(220);
        });
      } else {
        $tip.html(tipHtml);
      }
    };

    var chooseSilk = function (color) {
      threadColor = color;
      $silks.find('.silk-swatch')
        .removeClass('is-active').attr('aria-pressed', 'false')
        .filter('[data-color="' + color + '"]').addClass('is-active').attr('aria-pressed', 'true');
      saveSetting('gn-thread', color);
      $(document).trigger('threadcolor', [color]); // the needle cursor takes the same silk
    };

    $picker.on('click', '.stitch-choice', function () {
      chooseStitch($(this).data('stitch'), true);
    });
    $silks.on('click', '.silk-swatch', function () {
      chooseSilk($(this).data('color'));
    });

    /* ---------- 2e. Show me, Undo, Clear, Save image ---------- */
    // Points around a five-petal plum blossom (a "rose curve"), centered in the hoop.
    // The outline runs a little past its start (to 612 of 600) so the ends overlap and close.
    var blossomPoints = function () {
      var points = [];
      for (var i = 0; i <= 612; i++) {
        var t = (i / 600) * Math.PI * 2;
        var r = 150 * (0.32 + 0.68 * Math.pow(Math.abs(Math.cos(2.5 * t)), 0.75));
        points.push({ x: 250 + r * Math.cos(t - Math.PI / 2), y: 250 + r * Math.sin(t - Math.PI / 2) });
      }
      return points;
    };

    var sewSample = function () {
      var points = blossomPoints();
      var stroke = null;
      var sent = 0;
      var feed = function (upTo) {
        for (; sent < upTo; sent++) {
          if (sent === 0) {
            stroke = beginStroke(points[0], stitchType, threadColor);
          } else {
            stroke.walker.to(points[sent]);
          }
        }
      };

      sewingSample = true;
      $actions.prop('disabled', true);

      // animate() counts from 0 to 1 over three seconds; each step sews a little more
      $({ progress: 0 }).animate({ progress: 1 }, {
        duration: 3200,
        easing: 'linear',
        step: function (now) {
          feed(Math.floor(now * points.length));
          showCount();
        },
        complete: function () {
          feed(points.length);
          stroke.sewer.end();
          // The heart of the flower: gold seed knots. They belong to the same
          // stroke, so one Undo takes away the whole blossom.
          for (var k = 0; k < 16; k++) {
            var spin = Math.random() * Math.PI * 2;
            var distance = Math.sqrt(Math.random()) * 20;
            var knot = { kind: 'knot', x: 250 + Math.cos(spin) * distance, y: 250 + Math.sin(spin) * distance,
              r: 2.4 + Math.random() * 0.6, color: SILKS[2].color };
            stroke.items.push(knot);
            stroke.count += 1;
            drawItem(knot);
          }
          sewingSample = false;
          $actions.prop('disabled', false);
          showCount();
        }
      });
    };

    var undo = function () {
      if (!strokes.length) {
        return;
      }
      strokes.pop();
      repaint();
      showCount();
      if (!strokes.length) {
        $hint.stop(true, true).fadeIn(250);
      }
    };

    var clearHoop = function () {
      if (!strokes.length) {
        return;
      }
      // Effects: the embroidery fades away, and fresh silk fades in
      $canvas.stop(true, true).fadeOut(250, function () {
        strokes = [];
        repaint();
        showCount();
        $canvas.fadeIn(250);
        $hint.stop(true, true).fadeIn(250);
      });
    };

    var saveImage = function () {
      var $link = $('<a></a>')
        .attr({ href: canvas.toDataURL('image/png'), download: 'golden-needle-sampler.png' })
        .appendTo('body');
      $link[0].click();
      $link.remove();
    };

    // Event delegation: one handler for the four buttons
    $tryStitch.on('click', '[data-action]', function () {
      if (sewingSample) {
        return;
      }
      var action = $(this).data('action');
      if (action === 'show') {
        sewSample();
      } else if (action === 'undo') {
        undo();
      } else if (action === 'clear') {
        clearHoop();
      } else {
        saveImage();
      }
    });

    /* ---------- 2f. Start ---------- */
    var resizeTimer = null;
    $(window).on('resize', function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(sizePad, 150);
    });

    chooseStitch('satin', false);
    chooseSilk(threadColor);
    showCount();
    sizePad();
  }
});
