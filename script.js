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

  // Smooth fade-out when leaving the page via an internal link. The fade-in
  // itself is the CSS `pageEnter` animation on <main>; this is its mirror.
  // With reduced motion, navigation is instant.
  var mainEl = document.querySelector('main');
  var leaving = false;

  var isInternalPageLink = function (link) {
    var href = link.getAttribute('href') || '';
    if (!href || href.charAt(0) === '#' || link.target === '_blank' || link.hasAttribute('download')) return false;
    if (/^(mailto:|tel:|javascript:)/i.test(href)) return false;
    return true;
  };

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    var link = e.target.closest ? e.target.closest('a') : null;
    if (!link || !isInternalPageLink(link) || prefersReduced() || leaving) return;

    e.preventDefault();
    leaving = true;
    var dest = link.href;

    if (mainEl && mainEl.animate) {
      var anim = mainEl.animate(
        [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(-10px)' }],
        { duration: 280, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' }
      );
      anim.onfinish = function () { window.location.href = dest; };
      // Safety net in case the animation never fires onfinish.
      setTimeout(function () { window.location.href = dest; }, 400);
    } else {
      window.location.href = dest;
    }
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

  // In-page anchors: smooth scroll with the fixed-nav offset (scroll-padding-top).
  // Works on every page, not just when the mobile drawer exists.
  document.addEventListener('click', function (e) {
    var link = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!link) return;
    var id = link.getAttribute('href');
    if (!id || id === '#') return;
    var target = document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    closeMenu();
    target.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'start' });
    if (history.replaceState) history.replaceState(null, '', id);
  });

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
     Sticky positioning (CSS) does the physical stacking — each card rides up
     and locks under the nav, and unstacks in reverse on scroll up. Here we
     add a subtle depth scale to the card being covered. Layout positions are
     cached on load/resize so scroll handling is read-free and writes only
     `transform` (GPU-composited) — no per-frame layout or filter repaints.
     ---------------------------------------------------------------------- */
  var stack = document.querySelector('.stack');

  if (stack) {
    var cards = Array.prototype.slice.call(stack.querySelectorAll('.stack-card'));
    var stackTicking = false;
    var docTops = [];
    var lastScale = [];

    cards.forEach(function (card, i) {
      card.style.setProperty('--i', i);
      card.style.setProperty('--count', cards.length);
      lastScale[i] = 1;
    });

    var measureStack = function () {
      // offsetTop chain is layout-only and measured once per resize.
      docTops = cards.map(function (card) {
        var top = 0;
        var el = card;
        while (el) {
          top += el.offsetTop;
          el = el.offsetParent;
        }
        return top;
      });
    };

    var updateStack = function () {
      stackTicking = false;
      if (prefersReduced()) return;

      var vh = window.innerHeight;
      var scrollY = window.pageYOffset || document.documentElement.scrollTop;
      var span = vh * 0.6;

      for (var i = 0; i < cards.length - 1; i++) {
        // How far the next card has travelled up toward its sticky slot.
        var nextViewportTop = docTops[i + 1] - scrollY;
        var progress = 1 - nextViewportTop / span;
        if (progress < 0) progress = 0;
        else if (progress > 1) progress = 1;

        var scale = 1 - progress * 0.055;
        if (Math.abs(scale - lastScale[i]) > 0.0008) {
          lastScale[i] = scale;
          cards[i].style.transform = 'scale(' + scale.toFixed(4) + ')';
        }
      }
    };

    var requestStackUpdate = function () {
      if (stackTicking) return;
      stackTicking = true;
      requestAnimationFrame(updateStack);
    };

    if (!prefersReduced()) {
      measureStack();
      updateStack();
      // Promote cards to their own layer only while the deck is near the viewport.
      if ('IntersectionObserver' in window) {
        var stackObserver = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            cards.forEach(function (card) {
              card.classList.toggle('is-stacking', entry.isIntersecting);
            });
          });
        }, { rootMargin: '25% 0px 25% 0px' });
        stackObserver.observe(stack);
      } else {
        cards.forEach(function (card) { card.classList.add('is-stacking'); });
      }
      window.addEventListener('scroll', requestStackUpdate, { passive: true });
      window.addEventListener('resize', function () {
        measureStack();
        requestStackUpdate();
      });
      // Re-measure once fonts/images settle, since card heights can shift.
      window.addEventListener('load', function () {
        measureStack();
        requestStackUpdate();
      });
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
        submitBtn.classList.add('is-submitting');
        submitBtn.setAttribute('aria-busy', 'true');
        submitBtn.innerHTML = '<span>Submitting...</span><span class="submit-spinner" aria-hidden="true"></span>';
      }

      var spinnerTimer = setTimeout(function () {
        if (!submitBtn) return;
        var spinner = submitBtn.querySelector('.submit-spinner');
        if (spinner) spinner.remove();
      }, 2000);

      var requestResult = fetch(action, {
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
        .then(function (response) {
          return { response: response };
        }, function (error) {
          return { error: error };
        });

      var minimumSubmitTime = new Promise(function (resolve) {
        setTimeout(resolve, 2000);
      });

      Promise.all([requestResult, minimumSubmitTime])
        .then(function (results) {
          if (results[0].error) throw results[0].error;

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
          clearTimeout(spinnerTimer);
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.classList.remove('is-submitting');
            submitBtn.removeAttribute('aria-busy');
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
