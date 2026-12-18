/* ========================================================================
   AFFLUENT ACCORD — Shared Site Logic
   ------------------------------------------------------------------------
   01. Page entry (scroll reset + fade-up)
   02. Navigation (scroll state + mobile drawer)
   03. Scroll reveals (IntersectionObserver)
   04. Stacking niche cards (scroll-linked depth)
   05. FAQ accordion
   06. Forms (AJAX → Formspree + custom success UI)
   ======================================================================== */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var prefersReduced = function () { return reduceMotion.matches; };

  /* ----------------------------------------------------------------------
     01. PAGE ENTRY
     Always land at the very top; the fade-up itself is a CSS animation on
     `main` so it paints on first frame with no flash of unstyled content.
     ---------------------------------------------------------------------- */
  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }

  function scrollToTop() {
    window.scrollTo(0, 0);
  }

  // Browsers may restore scroll after load — force (0,0) once settled.
  scrollToTop();
  window.addEventListener('load', function () {
    scrollToTop();
    // One deferred pass covers late layout shifts (fonts, images).
    requestAnimationFrame(scrollToTop);
  });
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) scrollToTop();
  });

  /* ----------------------------------------------------------------------
     02. NAVIGATION
     ---------------------------------------------------------------------- */
  var nav = document.querySelector('.nav');
  var navToggle = document.querySelector('.nav-toggle');
  var mobileMenu = document.getElementById('mobileMenu');

  if (nav) {
    var onNavScroll = function () {
      nav.classList.toggle('scrolled', window.scrollY > 24);
    };
    onNavScroll();
    window.addEventListener('scroll', onNavScroll, { passive: true });
  }

  function closeMenu() {
    if (!navToggle || !mobileMenu) return;
    navToggle.setAttribute('aria-expanded', 'false');
    mobileMenu.classList.remove('open');
    document.body.style.overflow = '';
  }

  if (navToggle && mobileMenu) {
    navToggle.addEventListener('click', function () {
      var open = navToggle.getAttribute('aria-expanded') === 'true';
      navToggle.setAttribute('aria-expanded', String(!open));
      mobileMenu.classList.toggle('open', !open);
      document.body.style.overflow = !open ? 'hidden' : '';
    });

    mobileMenu.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', closeMenu);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeMenu();
    });

    // Close the drawer if the viewport grows past the desktop breakpoint.
    window.addEventListener('resize', function () {
      if (window.innerWidth >= 900) closeMenu();
    });
  }

  /* ----------------------------------------------------------------------
     03. SCROLL REVEALS
     ---------------------------------------------------------------------- */
  var revealEls = document.querySelectorAll('.reveal');

  if (revealEls.length) {
    if (prefersReduced() || !('IntersectionObserver' in window)) {
      revealEls.forEach(function (el) { el.classList.add('is-visible'); });
    } else {
      var revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });

      revealEls.forEach(function (el) { revealObserver.observe(el); });
    }
  }

  /* ----------------------------------------------------------------------
     04. STACKING NICHE CARDS
     Sticky positioning (CSS) does the physical stacking. Here we feed each
     card its stack index and, on scroll, gently scale the card being covered
     so the deck reads as depth rather than a hard cut.
     ---------------------------------------------------------------------- */
  var stack = document.querySelector('.stack');

  if (stack) {
    var cards = Array.prototype.slice.call(stack.querySelectorAll('.stack-card'));

    cards.forEach(function (card, i) {
      card.style.setProperty('--i', i);
      card.style.setProperty('--count', cards.length);
    });

    if (!prefersReduced()) {
      var stackTicking = false;

      var updateStack = function () {
        stackTicking = false;
        var vh = window.innerHeight;

        cards.forEach(function (card, i) {
          var next = cards[i + 1];
          if (!next) {
            card.style.transform = '';
            return;
          }

          // How far the NEXT card has travelled up over this one (0 → 1).
          // 0 = next card still a viewport away; 1 = next card fully covering.
          var nextTop = next.getBoundingClientRect().top;
          var cardTop = card.getBoundingClientRect().top;
          var progress = Math.min(1, Math.max(0, 1 - (nextTop - cardTop) / (vh * 0.6)));

          var scale = 1 - progress * 0.06;
          var dim = 1 - progress * 0.25;
          card.style.transform = 'scale(' + scale.toFixed(4) + ')';
          card.style.filter = 'brightness(' + dim.toFixed(3) + ')';
        });
      };

      var requestStackUpdate = function () {
        if (stackTicking) return;
        stackTicking = true;
        requestAnimationFrame(updateStack);
      };

      window.addEventListener('scroll', requestStackUpdate, { passive: true });
      window.addEventListener('resize', requestStackUpdate);
      updateStack();
    }
  }

  /* ----------------------------------------------------------------------
     05. FAQ ACCORDION
     One open at a time; height is animated purely with CSS grid rows.
     ---------------------------------------------------------------------- */
  var faqItems = document.querySelectorAll('.faq-item');

  faqItems.forEach(function (item) {
    var button = item.querySelector('.faq-question');
    if (!button) return;

    button.addEventListener('click', function () {
      var isOpen = item.classList.contains('open');

      faqItems.forEach(function (other) {
        other.classList.remove('open');
        var btn = other.querySelector('.faq-question');
        if (btn) btn.setAttribute('aria-expanded', 'false');
      });

      if (!isOpen) {
        item.classList.add('open');
        button.setAttribute('aria-expanded', 'true');
      }
    });
  });

  /* ----------------------------------------------------------------------
     06. FORMS — AJAX to Formspree with custom success UI
     ---------------------------------------------------------------------- */
  var forms = document.querySelectorAll('form[data-ajax-form]');

  forms.forEach(function (form) {
    var stage = form.closest('.form-stage');
    var panel = form.closest('.form-panel');
    var success = stage ? stage.querySelector('.form-success') : null;
    var errorBox = form.querySelector('.form-error');
    var submitBtn = form.querySelector('[type="submit"]');
    var submitLabel = submitBtn ? submitBtn.innerHTML : '';
    var resetLink = success ? success.querySelector('.reset-link') : null;

    function showError(message) {
      if (!errorBox) return;
      errorBox.textContent = message;
      errorBox.classList.add('show');
    }

    function clearError() {
      if (!errorBox) return;
      errorBox.classList.remove('show');
      errorBox.textContent = '';
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearError();

      // Guard against an unconfigured placeholder endpoint.
      var action = form.getAttribute('action') || '';
      if (action.indexOf('YOUR_FORM_ID') !== -1) {
        showError('This form is not connected yet. Replace YOUR_FORM_ID in the form action with your Formspree ID.');
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = 'Sending…';
      }

      fetch(action, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' }
      })
        .then(function (response) {
          if (!response.ok) {
            return response.json().catch(function () { return {}; }).then(function (data) {
              var detail = data && data.errors && data.errors.length
                ? data.errors.map(function (err) { return err.message; }).join(' ')
                : 'Something went wrong. Please try again, or email hello@affluentaccord.team.';
              throw new Error(detail);
            });
          }
          return response;
        })
        .then(function () {
          // Fade the form out, then bring the success panel in its place.
          if (panel) panel.classList.add('is-hidden');
          if (success) {
            success.setAttribute('aria-hidden', 'false');
            // rAF so the transition runs after the display state is committed.
            requestAnimationFrame(function () {
              success.classList.add('is-visible');
            });
            var heading = success.querySelector('h3');
            if (heading) {
              heading.setAttribute('tabindex', '-1');
              heading.focus({ preventScroll: true });
            }
          }
        })
        .catch(function (err) {
          showError(err.message || 'Network error. Please check your connection and try again.');
        })
        .finally(function () {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = submitLabel;
          }
        });
    });

    // "Send another message" — reset the form and restore the input panel.
    if (resetLink && success) {
      resetLink.addEventListener('click', function (e) {
        e.preventDefault();
        form.reset();
        clearError();
        success.classList.remove('is-visible');
        success.setAttribute('aria-hidden', 'true');
        if (panel) panel.classList.remove('is-hidden');
        var firstField = form.querySelector('input, select, textarea');
        if (firstField) firstField.focus({ preventScroll: true });
      });
    }
  });
})();
