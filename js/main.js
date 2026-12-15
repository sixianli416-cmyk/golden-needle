/* ==========================================================================
   Golden Needle: custom jQuery code
   Final assignment: a new version of the HW6 website, made interactive with jQuery
   --------------------------------------------------------------------------
   HOW THIS FILE IS LOADED (at the bottom of index.html, learn.html, donate.html)
     1. js/jquery-4.1.0.min.js      the jQuery library
     2. js/bootstrap.bundle.min.js  Bootstrap's components (carousel, modal, tabs...)
     3. js/main.js                  this file: page interactions
     4. js/stitches.js              our second file: the needle cursor and the
                                    embroidery hoop, drawn on <canvas>

   Everything runs inside the jQuery ready event, so the HTML is on the page
   before any element is selected. One file serves all three pages: each page
   section first checks that its elements exist ($element.length).

   CONTENTS
     0. Setup and helpers
     1. Every page ........ navbar shadow, back-to-top button, tooltips and
                            popovers, "look closer" loupe on museum close-ups,
                            section labels that sew themselves in, silk sheen
                            that follows the mouse across photos
     2. Home .............. slideshow Pause/Play button, numbers that count up,
                            newsletter sign-up, the saying revealed line by
                            line, a thread that sews itself across the page
     3. Learning Center ... reading progress bar, open a school from the URL,
                            "Name that school" quiz, timeline filter
     4. Donate ............ live gift summary, sliding fields, campaign progress

   jQUERY TECHNIQUES USED (assignment checklist)
     Ready event ......... $(document).ready(function () { ... }) wraps this file
     Selectors ........... $('#id'), $('.class'), $('tag'), $('[data-x="y"]'),
                           $(this), .find(), .filter(), .not(), .children()
     Effects ............. fadeIn(), fadeOut(), slideDown(), slideUp(), hide(),
                           show(), animate() (scrolling, counting, progress bars)
     Dynamic content ..... .html(), .append(), .appendTo(), .before(), .wrap(), .text()
     Dynamic styling ..... .css(), .addClass(), .removeClass(), .toggleClass()
   ========================================================================== */

$(document).ready(function () {
  'use strict';

  /* ========================================================================
     0. SETUP AND HELPERS
     ======================================================================== */

  var $window = $(window);
  var $html = $('html');
  var $body = $('body');

  // Visitors who ask their device for "reduced motion" get no animations:
  // with jQuery.fx.off, every jQuery effect jumps straight to its end state.
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  $.fx.off = reduceMotion;

  // A mouse or trackpad that can hover (the loupe in 1d needs one)
  var canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // 18640 -> "18,640"
  function formatNumber(n) {
    return Math.round(n).toLocaleString('en-US');
  }

  // 18640 -> "$18,640"
  function money(n) {
    return '$' + formatNumber(n);
  }

  // Counts a number from one value to another with animate().
  // jQuery can animate any property of a plain object; the step function
  // writes each in-between value into the page.
  function countUp($target, from, to, options) {
    var settings = $.extend({ duration: 1600, delay: 0, format: formatNumber }, options);

    $({ value: from })
      .delay(settings.delay)
      .animate({ value: to }, {
        duration: settings.duration,
        easing: 'swing',
        step: function (now) {
          $target.text(settings.format(now));
        },
        complete: function () {
          $target.text(settings.format(to)); // land exactly on the final value
        }
      });
  }

  // True when the top of an element has scrolled above the bottom of the window
  function isInView($element, offset) {
    return $window.scrollTop() + $window.height() > $element.offset().top + (offset || 0);
  }

  // Runs a function once, the first time an element scrolls into view.
  // Each call gets its own event namespace, so .off() removes only its own handlers.
  var inViewCount = 0;
  function onceInView($element, callback) {
    inViewCount += 1;
    var namespace = '.inview' + inViewCount;

    var check = function () {
      if (isInView($element, 80)) {
        $window.off(namespace);
        callback();
      }
    };
    $window.on('scroll' + namespace + ' resize' + namespace, check);
    check();
  }

  /* ========================================================================
     1. EVERY PAGE
     ======================================================================== */

  /* ---------- 1a + 1b. Navbar shadow and back-to-top button ---------- */
  var $nav = $('.site-nav');

  // Dynamic content: the back-to-top button is created here, not in the HTML
  var $toTop = $('<button type="button" class="to-top" aria-label="Back to top" title="Back to top"></button>')
    .html('<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 19.5V5M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>')
    .hide()
    .appendTo($body);

  var toTopShown = false;
  var toTopBlocked = false; // true while the donate page's thank-you toast covers that corner

  function onPageScroll() {
    var scrolled = $window.scrollTop();

    // Dynamic styling: a hairline and soft shadow under the sticky navbar
    $nav.toggleClass('is-scrolled', scrolled > 8);

    // Effects: fade the button only when its state changes, not on every scroll event
    var show = scrolled > 700 && !toTopBlocked;
    if (show !== toTopShown) {
      toTopShown = show;
      if (show) {
        $toTop.stop(true, true).fadeIn(250);
      } else {
        $toTop.stop(true, true).fadeOut(250);
      }
    }
  }
  $window.on('scroll', onPageScroll);
  onPageScroll();

  $toTop.on('click', function () {
    // Bootstrap turns on CSS smooth scrolling, which fights jQuery's animation,
    // so it is switched off while animate() scrolls the page back up
    $html.css('scroll-behavior', 'auto');

    $('html, body')
      .stop(true)
      .animate({ scrollTop: 0 }, 700, 'swing')
      .promise()
      .done(function () {
        $html.css('scroll-behavior', '');
        $nav.find('.navbar-brand').trigger('focus'); // keyboard users carry on from the top
      });
  });

  /* ---------- 1c. Bootstrap tooltips and popovers (Bootstrap makes them opt-in) ---------- */
  $('[data-bs-toggle="tooltip"]').each(function () {
    bootstrap.Tooltip.getOrCreateInstance(this);
  });
  $('[data-bs-toggle="popover"]').each(function () {
    bootstrap.Popover.getOrCreateInstance(this);
  });

  /* ---------- 1d. "Look closer" loupe: a magnifying lens over museum close-ups ---------- */
  // Home: the crane in "Why we exist". Learning Center: the six stitch close-ups.
  // Only for a mouse or trackpad; on touch screens the photos stay as they are.
  var $closeUps = $('.mission-figure img, #stitchAccordion .figure-frame img');
  var ICON_ZOOM = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M15 15l5 5M10.5 8v5M8 10.5h5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

  if (canHover && $closeUps.length) {
    $closeUps.each(function () {
      var $img = $(this);
      var zoom = 2;
      var lensOuter = 0;
      var lensInner = 0;

      // Dynamic content: wrap the photo, then add a round lens and a small label
      $img.wrap('<div class="loupe-wrap"></div>');
      var $wrap = $img.parent();

      var $lens = $('<div class="loupe" aria-hidden="true"></div>')
        .css('background-image', 'url("' + $img.attr('src') + '")') // the same photo, shown bigger
        .appendTo($wrap);

      var $badge = $('<span class="loupe-badge" aria-hidden="true"></span>')
        .html(ICON_ZOOM + 'Hover to magnify')
        .appendTo($wrap);

      // Centers the lens on the pointer and slides the big photo inside it
      var moveLens = function (event) {
        var offset = $img.offset();
        var x = event.pageX - offset.left; // pointer position on the photo
        var y = event.pageY - offset.top;

        // Dynamic styling with .css(): position and background follow the mouse
        $lens.css({
          left: x - lensOuter / 2,
          top: y - lensOuter / 2,
          backgroundPosition: (lensInner / 2 - x * zoom) + 'px ' + (lensInner / 2 - y * zoom) + 'px'
        });
      };

      $wrap.on('mouseenter', function (event) {
        // Magnify at least 2x, or up to the photo's full resolution (at most 3x)
        zoom = Math.min(3, Math.max(2, $img[0].naturalWidth / $img.width()));
        lensOuter = $lens.outerWidth();
        lensInner = $lens.innerWidth();
        $lens.css('background-size', ($img.width() * zoom) + 'px ' + ($img.height() * zoom) + 'px');
        moveLens(event);

        $lens.stop(true, true).fadeIn(150);
        $badge.stop(true, true).fadeOut(150);
      });

      $wrap.on('mousemove', moveLens);

      $wrap.on('mouseleave', function () {
        $lens.stop(true, true).fadeOut(150);
        $badge.stop(true, true).fadeIn(150);
      });
    });
  }

  /* ---------- 1e. Section labels sew their little line in as they scroll into view ---------- */
  // CSS draws the line in front of each .eyebrow as running stitches; the class
  // .is-sewn makes it grow stitch by stitch. Labels already on screen are sewn at once.
  // (The slideshow's labels are sewn again with every slide, in 2a.)
  $html.addClass('js-sew');

  var sewLabels = function () {
    $('.eyebrow').not('.is-sewn, .hero-carousel .eyebrow').each(function () {
      var $label = $(this);
      if ($label.is(':visible') && isInView($label, 40)) {
        $label.addClass('is-sewn');
      }
    });
  };
  $window.on('scroll resize', sewLabels);
  $(document).on('shown.bs.tab', sewLabels); // labels inside a tab appear without scrolling
  sewLabels();

  /* ---------- 1f. Silk sheen: light follows the mouse across photos marked data-sheen ---------- */
  var $sheenPhotos = $('img[data-sheen]');

  if (canHover && $sheenPhotos.length) {
    $sheenPhotos.each(function () {
      // Dynamic content: wrap the photo in a frame that carries the light
      var $frame = $(this).wrap('<div class="silk-sheen"></div>').parent();
      // A card's "stretched link" covers the whole card, so listen on the card (or figure)
      var $area = $frame.closest('.card, figure');

      $area
        .on('mouseenter', function () { $frame.addClass('is-lit'); })
        .on('mouseleave', function () { $frame.removeClass('is-lit'); })
        .on('mousemove', function (event) {
          // Dynamic styling: two CSS custom properties place the highlight under the pointer
          var offset = $frame.offset();
          $frame.css({
            '--sheen-x': ((event.pageX - offset.left) / $frame.outerWidth()) * 100 + '%',
            '--sheen-y': ((event.pageY - offset.top) / $frame.outerHeight()) * 100 + '%'
          });
        });
    });
  }

  /* ========================================================================
     2. HOME PAGE
     ======================================================================== */

  /* ---------- 2a. Slideshow: autoplay with a Pause / Play button ---------- */
  // Bootstrap's Carousel still does the sliding; jQuery decides when to move on,
  // so visitors can stop the moving slides (an accessibility must).
  var $hero = $('#heroCarousel');

  if ($hero.length) {
    var hero = bootstrap.Carousel.getOrCreateInstance($hero[0], { ride: false, pause: false });
    var SLIDE_TIME = 7000; // milliseconds on each slide
    var heroTimer = null;
    var heroPaused = reduceMotion; // stays still for people who prefer less motion
    var heroHovered = false;
    var ICON_PAUSE = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 6.5v11M15 6.5v11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    var ICON_PLAY = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8.5 6.3v11.4l9.2-5.7z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';

    // Dynamic content: the button is created here and placed beside the arrows
    var $heroToggle = $('<button type="button" class="hero-toggle"></button>').appendTo($hero);

    // Swap the icon and label with .html() / .attr()
    var showHeroState = function () {
      var label = heroPaused ? 'Play slideshow' : 'Pause slideshow';
      $heroToggle.html(heroPaused ? ICON_PLAY : ICON_PAUSE).attr({ 'aria-label': label, title: label });
      $hero.toggleClass('is-paused', heroPaused);
    };

    // Keyboard focus inside the slideshow holds it still (a mouse click does not)
    var keyboardFocusInside = function () {
      var active = document.activeElement;
      return $.contains($hero[0], active) && $(active).is(':focus-visible');
    };

    var scheduleNextSlide = function () {
      window.clearTimeout(heroTimer);
      if (heroPaused || heroHovered || keyboardFocusInside()) {
        return;
      }
      heroTimer = window.setTimeout(function () {
        if (document.hidden) {
          scheduleNextSlide(); // the tab is in the background: try again later
        } else {
          hero.next();         // the 'slid' event below then schedules the next slide
        }
      }, SLIDE_TIME);
    };

    $hero
      .on('slide.bs.carousel', function () { window.clearTimeout(heroTimer); })
      .on('slid.bs.carousel', scheduleNextSlide)
      .on('mouseenter', function () { heroHovered = true; window.clearTimeout(heroTimer); })
      .on('mouseleave', function () { heroHovered = false; scheduleNextSlide(); })
      .on('focusin focusout', function () { window.setTimeout(scheduleNextSlide, 0); });

    $heroToggle.on('click', function () {
      heroPaused = !heroPaused;
      showHeroState();
      scheduleNextSlide();
    });

    // Each arriving slide sews its label line again (see 1e): remove the class,
    // then add it back a moment later so the CSS transition plays from the start
    $hero.find('.eyebrow').addClass('is-sewn');
    $hero.on('slide.bs.carousel', function (event) {
      var $label = $(event.relatedTarget).find('.eyebrow').removeClass('is-sewn');
      window.setTimeout(function () {
        $label.addClass('is-sewn');
      }, 60);
    });

    showHeroState();
    scheduleNextSlide();
  }

  /* ---------- 2b. Numbers strip: count up when it scrolls into view ---------- */
  var $stats = $('.stats');
  var $counters = $stats.find('.count[data-count]');

  if ($counters.length && !reduceMotion) {
    $counters.each(function () {
      var $count = $(this);
      // Screen readers get the real number at once; the moving digits are hidden from them
      $count.before($('<span class="visually-hidden"></span>').text($count.text()));
      $count.attr('aria-hidden', 'true').text('0');
    });

    onceInView($stats, function () {
      $counters.each(function (index) {
        var $count = $(this);
        countUp($count, 0, Number($count.data('count')), { delay: index * 160 });
      });
    });
  }

  /* ---------- 2c. Newsletter sign-up inside the Modal (demo: nothing is sent) ---------- */
  var $nlForm = $('#newsletterForm');

  if ($nlForm.length) {
    var $nlModal = $('#newsletterModal');
    var $nlThanks = $('#newsletterThanks');
    var $nlEmail = $('#nlEmail');

    $nlForm.on('submit', function (event) {
      event.preventDefault();
      if (!this.checkValidity()) {
        $nlForm.addClass('was-validated');
        $nlForm.find('input:invalid').first().trigger('focus');
        return;
      }

      // Dynamic content: a thank-you line that repeats the visitor's address.
      // .text() inserts what they typed as plain text, never as HTML.
      var $note = $('<span></span>')
        .append('Look for the next letter at ')
        .append($('<strong></strong>').text($nlEmail.val().trim()))
        .append($('#nlWorkshops').is(':checked') ? ', with news of workshops in New York.' : '.');
      $nlThanks.find('.thanks-note').html('Thanks for following the thread. ').append($note);

      // Effects: fade the form out, then fade the thank-you message in.
      // (Bootstrap's .d-none uses !important, so it is removed before fading.)
      $nlForm.fadeOut(200, function () {
        $nlThanks.removeClass('d-none').hide().fadeIn(300);
        $nlThanks.trigger('focus'); // keep focus inside the modal so Esc and Tab still work
      });
    });

    $nlModal.on('shown.bs.modal', function () {
      $nlEmail.trigger('focus');
    });

    // Start fresh each time the modal closes
    $nlModal.on('hidden.bs.modal', function () {
      $nlForm[0].reset();
      $nlForm.removeClass('was-validated').stop(true, true).show();
      $nlThanks.stop(true, true).addClass('d-none');
    });
  }

  /* ---------- 2d. The traditional saying appears one sentence at a time ---------- */
  var $saying = $('.quote-band .quote-text');

  if ($saying.length && !reduceMotion) {
    var sentences = $saying.text().match(/[^.]+\./g) || [];

    // Dynamic content: each sentence goes in its own span, and the thing being
    // stitched (flower, bird, tiger) gets a span for a stitched underline
    $saying.html($.map(sentences, function (sentence) {
      return '<span class="saying-line">' +
        sentence.trim().replace(/\b(flower|bird|tiger)\b/, '<span class="stitched-word">$1</span>') +
        '</span>';
    }).join(' '));

    var $lines = $saying.find('.saying-line').css('opacity', 0.15); // faint until it scrolls into view

    onceInView($saying, function () {
      $lines.each(function (index) {
        var $line = $(this);
        // Effects: delay() + animate() bring the sentences in one after another
        $line.delay(index * 700).animate({ opacity: 1 }, 700, function () {
          $line.addClass('is-sewn'); // then its underline is sewn (CSS)
        });
      });
    });
  }

  /* ---------- 2e. The thread above "Every master was once a beginner" sews itself ---------- */
  var $divider = $('.thread-divider');

  if ($divider.length) {
    onceInView($divider, function () {
      $divider.addClass('is-sewn'); // CSS reveals the stitches and gives the needle a tug
    });
  }

  /* ========================================================================
     3. LEARNING CENTER
     ======================================================================== */

  /* ---------- 3a. Reading progress bar under the navbar ---------- */
  if ($('.learn-section').length) {
    // Dynamic content: the bar is added to the navbar by jQuery
    var $readingBar = $('<div class="reading-progress" aria-hidden="true"><span></span></div>')
      .appendTo($nav)
      .children('span');

    var updateReadingBar = function () {
      var maxScroll = $(document).height() - $window.height();
      var percent = maxScroll > 0 ? Math.min(100, ($window.scrollTop() / maxScroll) * 100) : 0;
      $readingBar.css('width', percent + '%'); // dynamic styling with .css()
    };
    $window.on('scroll resize', updateReadingBar);
    updateReadingBar();
  }

  /* ---------- 3b. Open a school tab from the address, e.g. learn.html#xiang ---------- */
  var $schoolTabs = $('#schoolTabs');

  if ($schoolTabs.length) {
    var openTabFromHash = function () {
      var hash = window.location.hash;
      if (!/^#(su|xiang|yue|shu)$/.test(hash)) {
        return;
      }
      var $trigger = $schoolTabs.find('[data-bs-target="' + hash + '"]');
      bootstrap.Tab.getOrCreateInstance($trigger[0]).show();
      $('#schools')[0].scrollIntoView();
    };
    openTabFromHash();
    $window.on('hashchange', openTabFromHash);
  }

  /* ---------- 3c. "Name that school" quiz (built entirely by jQuery) ---------- */
  var $quiz = $('#schoolQuiz');

  if ($quiz.length) {
    var SCHOOLS = {
      su: { name: 'Su', place: 'Jiangsu' },
      xiang: { name: 'Xiang', place: 'Hunan' },
      yue: { name: 'Yue', place: 'Guangdong' },
      shu: { name: 'Shu', place: 'Sichuan' }
    };

    // Every clue comes from this page, so all the answers are here to find
    var CLUES = [
      { text: 'Its showpiece is double-sided embroidery, finished on the front and on the back.',
        answer: 'su', note: 'Su embroiderers work on sheer silk so that both faces look finished.' },
      { text: 'A “fluffy” stitch called pengmao makes its tigers look ready to leap.',
        answer: 'xiang', note: 'Yu Zhenhui developed pengmao in the 1950s.' },
      { text: 'Its workshops twisted peacock feathers into thread and built glittering relief from couched gold.',
        answer: 'yue', note: 'Yue, or Cantonese, embroidery has always experimented with materials.' },
      { text: 'Tradition records 122 stitches in 12 families, and its best-loved subject is the giant panda.',
        answer: 'shu', note: 'Shu embroidery comes from Chengdu, in Sichuan Province.' },
      { text: 'Silks from the Mawangdui tombs show that needlework in its home city was already superb 2,000 years ago.',
        answer: 'xiang', note: 'Mawangdui is in Changsha, the center of Xiang embroidery.' },
      { text: 'Shen Shou’s “simulation embroidery,” which borrowed light and shadow from Western painting, grew out of this school.',
        answer: 'su', note: 'One of her embroidered portraits won a top prize in San Francisco in 1915.' },
      { text: 'Its port city sent embroidered silk shawls by way of Manila to Mexico and Peru.',
        answer: 'yue', note: 'That port was Guangzhou, in Guangdong Province.' },
      { text: 'By the Song dynasty (960–1279) it was already among the most admired embroidery in China.',
        answer: 'shu', note: 'Its surfaces are smooth and even, with crisp edges and precise color.' }
    ];
    var ROUND_LENGTH = 5;
    var round = [];      // the clues for this round
    var current = 0;     // which clue is showing
    var score = 0;
    var answered = false;

    // Dynamic content: the whole quiz box is written with .html() ...
    $quiz.html(
      '<div class="quiz-card">' +
        '<p class="eyebrow">Test yourself</p>' +
        '<h3 class="quiz-title">Name that school</h3>' +
        '<p class="quiz-intro">Five clues from this page. Pick the school each one describes.</p>' +
        '<div class="quiz-status"><span class="quiz-step"></span><span class="quiz-score"></span></div>' +
        '<div class="quiz-meter" aria-hidden="true"><span></span></div>' +
        '<div class="quiz-question">' +
          '<div class="quiz-prompt" tabindex="-1">' +
            '<p class="visually-hidden quiz-step-sr"></p>' +
            '<p class="quiz-clue"></p>' +
          '</div>' +
          '<div class="quiz-options" role="group" aria-label="Choose a school"></div>' +
          '<div class="quiz-feedback" role="status"></div>' +
          '<button type="button" class="btn btn-cinnabar quiz-next">Next question</button>' +
        '</div>' +
        '<div class="quiz-result" tabindex="-1">' +
          '<p class="quiz-final"></p>' +
          '<p class="quiz-message"></p>' +
          '<button type="button" class="btn btn-outline-ink quiz-again">Try again</button>' +
        '</div>' +
      '</div>'
    );

    var $step = $quiz.find('.quiz-step');
    var $stepForReaders = $quiz.find('.quiz-step-sr');
    var $scoreText = $quiz.find('.quiz-score');
    var $meter = $quiz.find('.quiz-meter span');
    var $question = $quiz.find('.quiz-question');
    var $prompt = $quiz.find('.quiz-prompt');
    var $clue = $quiz.find('.quiz-clue');
    var $options = $quiz.find('.quiz-options');
    var $feedback = $quiz.find('.quiz-feedback');
    var $next = $quiz.find('.quiz-next');
    var $result = $quiz.find('.quiz-result');

    // ... and one answer button per school is added with .append()
    $.each(SCHOOLS, function (key, school) {
      $options.append(
        '<button type="button" class="quiz-option" data-school="' + key + '">' +
          '<span class="quiz-name">' + school.name + '</span>' +
          '<span class="quiz-place">' + school.place + '</span>' +
        '</button>'
      );
    });
    var $optionButtons = $options.children('.quiz-option');

    // Shuffle a copy of the clues (Fisher–Yates) and keep the first five
    var newRound = function () {
      var pool = CLUES.slice();
      for (var i = pool.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var swap = pool[i];
        pool[i] = pool[j];
        pool[j] = swap;
      }
      round = pool.slice(0, ROUND_LENGTH);
      current = 0;
      score = 0;
    };

    var showQuestion = function () {
      var stepText = 'Question ' + (current + 1) + ' of ' + round.length;
      answered = false;
      $step.text(stepText);
      $stepForReaders.text(stepText + '.');
      $scoreText.text('Score ' + score);
      $clue.text(round[current].text);
      $optionButtons.removeClass('is-correct is-wrong is-faded').attr('aria-disabled', 'false');
      $feedback.empty();
      $next.hide();
      // animate(): the thin meter grows as you move through the round
      $meter.stop(true).animate({ width: (current / round.length) * 100 + '%' }, 400);
    };

    var showResult = function () {
      var message;
      if (score === round.length) {
        message = 'A master’s eye! You can tell all four schools apart.';
      } else if (score >= 3) {
        message = 'Nicely done. Open the tabs above to review the ones you missed.';
      } else {
        message = 'Every master was once a beginner. Read the four tabs above, then try again.';
      }
      $step.text('Round complete');
      $meter.stop(true).animate({ width: '100%' }, 400);
      $result.find('.quiz-final').html(score + '<span> / ' + round.length + '</span>');
      $result.find('.quiz-message').text(message);

      $question.fadeOut(150, function () {
        $result.fadeIn(250);
        $result.trigger('focus');
      });
    };

    // Event delegation: one handler covers all four answer buttons
    $options.on('click', '.quiz-option', function () {
      if (answered) {
        return;
      }
      answered = true;

      var clue = round[current];
      var $choice = $(this);
      var isRight = $choice.data('school') === clue.answer;
      if (isRight) {
        score += 1;
      }

      // Dynamic styling: mark the right answer and the wrong pick, dim the rest
      $optionButtons.attr('aria-disabled', 'true');
      $optionButtons.filter('[data-school="' + clue.answer + '"]').addClass('is-correct');
      if (!isRight) {
        $choice.addClass('is-wrong');
      }
      $optionButtons.not('.is-correct, .is-wrong').addClass('is-faded');

      // Dynamic content + effect: explain the answer, then offer the next clue
      $feedback.html(
        '<p class="quiz-feedback-box"><strong>' +
          (isRight ? 'Right, it’s ' : 'Not quite: it’s ') + SCHOOLS[clue.answer].name + '.</strong> ' +
          clue.note +
        '</p>'
      );
      $feedback.children().hide().fadeIn(250);
      $scoreText.text('Score ' + score);
      $next.text(current === round.length - 1 ? 'See my score' : 'Next question').fadeIn(250);
      $next.trigger('focus');
    });

    $next.on('click', function () {
      current += 1;
      if (current < round.length) {
        $question.fadeOut(150, function () {
          showQuestion();
          $question.fadeIn(200);
          $prompt.trigger('focus');
        });
      } else {
        showResult();
      }
    });

    $result.on('click', '.quiz-again', function () {
      newRound();
      $result.fadeOut(150, function () {
        showQuestion();
        $question.fadeIn(200);
        $prompt.trigger('focus');
      });
    });

    // First round
    $result.hide();
    newRound();
    showQuestion();
  }

  /* ---------- 3d. Timeline filter ---------- */
  var $timeline = $('.timeline');

  if ($timeline.length) {
    var $events = $timeline.children('.list-group-item');
    var FILTERS = [
      { key: 'all', label: 'All' },
      { key: 'early', label: 'Before 1900' },
      { key: 'modern', label: '1900s' },
      { key: 'today', label: 'Since 2000' },
      { key: 'unesco', label: 'UNESCO' }
    ];

    // Selectors: which events belong to a filter (by class or by data attribute)
    var eventsFor = function (key) {
      if (key === 'all') {
        return $events;
      }
      if (key === 'unesco') {
        return $events.filter('.is-highlight');
      }
      return $events.filter('[data-era="' + key + '"]');
    };

    // Dynamic content: the filter buttons (with live counts) and a summary line
    var $filterBar = $('<div class="timeline-filter" role="group" aria-label="Filter the timeline"></div>');
    $.each(FILTERS, function (index, filter) {
      $filterBar.append(
        '<button type="button" class="filter-btn" data-filter="' + filter.key + '" aria-pressed="false">' +
          filter.label + ' <span class="filter-count">' + eventsFor(filter.key).length + '</span>' +
        '</button>'
      );
    });
    var $summary = $('<p class="timeline-count" aria-live="polite"></p>');
    $timeline.before($filterBar, $summary);

    var applyFilter = function (key) {
      var $show = eventsFor(key);

      // Effects: slide the other events up and out, slide the chosen ones down
      $events.not($show).stop(true, true).slideUp(250);
      $show.stop(true, true).slideDown(250);

      // Dynamic styling: only the chosen button looks pressed
      $filterBar.find('.filter-btn')
        .removeClass('is-active').attr('aria-pressed', 'false')
        .filter('[data-filter="' + key + '"]').addClass('is-active').attr('aria-pressed', 'true');

      $summary.html(key === 'all'
        ? 'Showing all <strong>' + $events.length + '</strong> events'
        : 'Showing <strong>' + $show.length + '</strong> of ' + $events.length + ' events');
    };

    $filterBar.on('click', '.filter-btn', function () {
      applyFilter($(this).data('filter'));
    });
    applyFilter('all');
  }

  /* ========================================================================
     4. DONATE PAGE
     ======================================================================== */
  var $donateForm = $('#donateForm');

  if ($donateForm.length) {
    var IMPACT = {
      25: 'gives one workshop student a starter kit: needles, silk floss and a hoop.',
      50: 'keeps one apprentice in silk thread for a month.',
      100: 'pays for a full day of one-on-one teaching with a master.',
      250: 'lets us film one technique, start to finish, for the open archive.'
    };
    var TIERS = [250, 100, 50, 25];

    var $freqMonthly = $('#freqMonthly');
    var $amtOther = $('#amtOther');
    var $otherInput = $('#otherAmount');
    var $otherWrap = $('#otherAmountWrap');
    var $dedicate = $('#dedicate');
    var $honoree = $('#honoree');
    var $dedicateWrap = $('#dedicateWrap');
    var $impactNote = $('.impact-note');
    var $impactText = $('#impactText');
    var $donateBtn = $('#donateBtn');
    var $btnLabel = $donateBtn.find('.btn-label');
    var $spinner = $donateBtn.find('.spinner-border');
    var $tiers = $('.tiers .list-group-item');
    var $tierFlag = $('<span class="tier-flag">Your gift</span>'); // moved from row to row
    var $toast = $('#thanksToast');
    var $toastBody = $('#thanksToastBody');
    var processing = false;

    /* ---------- 4a. Live gift summary: impact sentence, button label, chosen tier ---------- */
    var currentAmount = function () {
      var $checked = $donateForm.find('input[name="amount"]:checked');
      if (!$checked.length) {
        return 0;
      }
      if ($checked.val() === 'other') {
        var typed = Math.floor(Number($otherInput.val()));
        return typed > 0 ? typed : 0;
      }
      return Number($checked.val());
    };

    // The largest tier an amount reaches ($120 reaches $100), or 0 below $25
    var tierFor = function (amount) {
      return TIERS.filter(function (tier) { return amount >= tier; })[0] || 0;
    };

    var buttonText = function (amount) {
      if (!amount) {
        return 'Enter an amount';
      }
      return 'Give ' + money(amount) + ($freqMonthly.is(':checked') ? ' monthly' : ' once');
    };

    // Changes text only when it is really different. Safari cancels a click
    // if the text under the pointer is replaced between mousedown and mouseup.
    var setText = function ($element, text) {
      if ($element.text() !== text) {
        $element.text(text);
        return true;
      }
      return false;
    };

    var update = function () {
      // Effects: the "Other" amount field slides open only when "Other" is chosen.
      // A disabled field is skipped by the browser's validation.
      if ($amtOther.is(':checked')) {
        $otherInput.prop({ disabled: false, required: true });
        $otherWrap.stop(true).slideDown(200);
      } else {
        $otherInput.prop({ disabled: true, required: false });
        $otherWrap.stop(true).slideUp(200);
      }

      var amount = currentAmount();
      var tier = tierFor(amount);
      var message;
      if (IMPACT[amount]) {
        message = money(amount) + ' ' + IMPACT[amount];
      } else if (tier) {
        message = 'Every ' + money(tier) + ' ' + IMPACT[tier];
      } else if (amount > 0) {
        message = 'Every gift counts: ' + money(amount) + ' buys silk floss for a beginner.';
      } else {
        message = 'Enter an amount to see what it can do.';
      }
      if ($freqMonthly.is(':checked') && amount > 0) {
        message += ' Monthly gifts let us plan apprenticeships a full year ahead.';
      }

      // A quick fade (animate on opacity) so the eye notices the new sentence
      if (setText($impactText, message)) {
        $impactNote.stop(true).css('opacity', 0.35).animate({ opacity: 1 }, 350);
      }
      if (!processing) {
        setText($btnLabel, buttonText(amount));
      }

      // Dynamic styling + content: highlight the matching row in "What your gift does"
      var $match = $tiers.filter('[data-tier="' + tier + '"]');
      $tiers.not($match).removeClass('is-active');
      if ($match.length) {
        $match.addClass('is-active');
        $tierFlag.appendTo($match.find('.tier-text'));
      } else {
        $tierFlag.detach();
      }
    };

    // Recalculate only when the amount or frequency changes (not on every text field)
    $donateForm.on('change', 'input[name="amount"], input[name="frequency"]', update);
    $otherInput.on('input', update);

    /* ---------- 4b. "Give in honor of someone": the name field slides open ---------- */
    $dedicate.on('change', function () {
      var on = $dedicate.is(':checked');
      $honoree.prop('disabled', !on);
      $dedicate.attr('aria-expanded', on ? 'true' : 'false');
      if (on) {
        $dedicateWrap.stop(true).slideDown(200);
      } else {
        $dedicateWrap.stop(true).slideUp(200);
      }
    });

    /* ---------- 4c. Campaign card: the bar and totals animate into place ---------- */
    var $campaign = $('.campaign-card');
    var $raised = $campaign.find('.big');
    var $bar = $campaign.find('.progress-bar');
    var $percent = $campaign.find('.campaign-percent');
    var $donors = $campaign.find('.campaign-donors');
    var campaign = {
      raised: Number($campaign.data('raised')),
      goal: Number($campaign.data('goal')),
      donors: Number($campaign.data('donors'))
    };
    var campaignShown = reduceMotion; // with reduced motion the card simply stays as it is

    var percentFunded = function () {
      return (campaign.raised / campaign.goal) * 100;
    };
    var percentText = function (n) {
      return Math.round(n) + '% funded';
    };

    if (!campaignShown) {
      // jQuery animates the bar, so Bootstrap's own CSS transition is switched off
      $bar.css({ transition: 'none', width: '0%' });
      $raised.text(money(0));
      $percent.text(percentText(0));

      onceInView($campaign, function () {
        campaignShown = true;
        $bar.animate({ width: Math.min(100, percentFunded()) + '%' }, 1400);
        countUp($raised, 0, campaign.raised, { duration: 1400, format: money });
        countUp($percent, 0, percentFunded(), { duration: 1400, format: percentText });
      });
    }

    // After a (demo) gift, the totals grow by that amount
    var addGiftToCampaign = function (amount) {
      var before = campaign.raised;
      campaign.raised += amount;
      campaign.donors += 1;

      $donors.text(formatNumber(campaign.donors) + ' donors');
      $campaign.find('.progress').attr('aria-valuenow', Math.min(100, Math.round(percentFunded())));
      if (!campaignShown) {
        return; // the card has not scrolled into view yet; its animation will use the new totals
      }

      countUp($raised, before, campaign.raised, { duration: 900, format: money });
      $percent.text(percentText(percentFunded()));
      $bar.stop(true).animate({ width: Math.min(100, percentFunded()) + '%' }, 900);

      // A short highlight ring so the change is noticed
      $campaign.addClass('is-updated');
      window.setTimeout(function () {
        $campaign.removeClass('is-updated');
      }, 1400);
    };

    /* ---------- 4d. Submit: spinner, thank-you toast, form starts over ---------- */
    $donateForm.on('submit', function (event) {
      event.preventDefault();
      if (!this.checkValidity()) {
        $donateForm.addClass('was-validated');
        $donateForm.find('input:invalid').first().trigger('focus');
        return;
      }

      var amount = currentAmount();
      var firstName = $('#firstName').val().trim();
      var monthly = $freqMonthly.is(':checked');

      // Bootstrap Spinner while we "process" the gift
      processing = true;
      $donateBtn.prop('disabled', true);
      $spinner.removeClass('d-none');
      $btnLabel.text('Processing');

      window.setTimeout(function () {
        processing = false;
        $spinner.addClass('d-none');
        $donateBtn.prop('disabled', false);

        // Dynamic content: build the message (.text() keeps typed names as plain text)
        $toastBody.empty().append(
          'Thank you, ', $('<strong></strong>').text(firstName), '! Your ',
          $('<strong></strong>').text(money(amount) + (monthly ? ' monthly' : '')),
          ' gift now shows in the Apprenticeship Fund. This is a demo, so no money changed hands.'
        );
        bootstrap.Toast.getOrCreateInstance($toast[0]).show();
        addGiftToCampaign(amount);

        // Start the form over
        $donateForm[0].reset();
        $donateForm.removeClass('was-validated');
        $honoree.prop('disabled', true);
        $dedicate.attr('aria-expanded', 'false');
        $dedicateWrap.stop(true).slideUp(200);
        update();
      }, 1400);
    });

    // The toast sits in the same corner as the back-to-top button (1b): step aside while it shows
    $toast
      .on('show.bs.toast', function () {
        toTopBlocked = true;
        onPageScroll();
      })
      .on('hidden.bs.toast', function () {
        toTopBlocked = false;
        onPageScroll();
      });

    update();
  }
});
