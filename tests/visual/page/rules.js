// Runs in the page after measure.js. Rules that hold for every page, whatever it shows: corners, and room for longer words.
(() => {
  const { ABSENT, SIDES, fieldsOf, fieldWords, boxOf, colorOf, hasOwnWords, isShown, px, stopsOf } = window.read;
  const isSurface = (el) => {
    const style = getComputedStyle(el);
    const hasLine = SIDES.some(
      (side) =>
        style[`border${side}Style`] !== 'none' &&
        px(style[`border${side}Width`]) &&
        colorOf(style[`border${side}Color`])[3],
    );
    return (
      colorOf(style.backgroundColor)[3] > 0 ||
      style.backgroundImage.includes('gradient') ||
      hasLine ||
      style.boxShadow !== 'none'
    );
  };
  const nameOf = (el) => el.dataset.part || el.textContent.trim().slice(0, 30) || el.tagName.toLowerCase();
  function* ancestors(el) {
    for (let at = el.parentElement; at && at !== document.body; at = at.parentElement) yield at;
  }
  const cornerOf = (el) => {
    const { corners: own, width, height } = boxOf(el);
    return { own, isRound: own.every((c) => c >= Math.min(width, height) / 2 - 0.6) };
  };
  /** Each box you can see that has a corner, with the corner of the box it lies in. */
  const corners = () =>
    [...document.body.querySelectorAll('*')]
      .filter((el) => el instanceof HTMLElement && !el.closest(ABSENT) && isShown(el) && isSurface(el))
      .map((el) => {
        const around = [...ancestors(el)].find((a) => isSurface(a) && boxOf(a).corners.some(Boolean));
        return { name: nameOf(el), ...cornerOf(el), outer: around ? cornerOf(around) : null };
      })
      .filter((box) => box.own.some(Boolean));
  const linesOf = (el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return new Set([...range.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top / 6))).size;
  };
  const textBoxes = () =>
    [...document.body.querySelectorAll('*')].filter((el) => {
      const { width, height } = el.getBoundingClientRect();
      return hasOwnWords(el) && !el.closest(ABSENT) && isShown(el) && width > 1.5 && height > 1.5;
    });
  const wasOneLine = new Set();
  const PRESSED = 'button, a, [role="button"], [role="tab"], [role="menuitem"]';
  const pressedBoxes = () =>
    [...document.body.querySelectorAll(PRESSED)].filter((el) => {
      const { width, height } = el.getBoundingClientRect();
      return !el.closest(ABSENT) && isShown(el) && width > 1.5 && height > 1.5 && linesOf(el) > 0;
    });
  /** Every word 40% longer, with tall and deep letters, as in a language that needs more room. */
  const longer = (text) => text.replace(/\S+/g, (word) => word + 'Åĝ'.repeat(Math.ceil(word.length / 5)));
  const stretch = () => {
    for (const field of fieldsOf(document.body)) {
      if (field.value) field.value = longer(field.value);
      else field.placeholder = longer(field.placeholder);
    }
    const boxes = textBoxes();
    for (const el of [...boxes, ...pressedBoxes()]) if (linesOf(el) === 1) wasOneLine.add(el);
    const texts = boxes.flatMap((el) => [...el.childNodes]).filter((node) => node.nodeType === 3);
    for (const text of texts) text.textContent = longer(text.textContent);
  };
  const textRect = (el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect();
  };
  const isCut = (el) => {
    const { overflowX, overflowY } = getComputedStyle(el);
    const wide = overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1;
    return wide || (overflowY === 'hidden' && el.scrollHeight > el.clientHeight + 2);
  };
  const clippedByParent = (el, text) =>
    [...ancestors(el)].some((parent) => {
      const { overflowX, overflowY } = getComputedStyle(parent);
      const box = parent.getBoundingClientRect();
      const clips = (overflow) => ['hidden', 'clip'].includes(overflow);
      return (
        (clips(overflowX) && (text.right > box.right + 1 || text.left < box.left - 1)) ||
        (clips(overflowY) && (text.bottom > box.bottom + 1 || text.top < box.top - 1))
      );
    });
  const sticksOut = (el) => {
    const box = el.closest(`${PRESSED}, [data-part]`)?.getBoundingClientRect();
    const text = textRect(el);
    return (
      box !== undefined &&
      (text.right > box.right + 1 || text.left < box.left - 1 || text.bottom > box.bottom + 1 || text.top < box.top - 1)
    );
  };
  const breaksNow = (el) => wasOneLine.has(el) && linesOf(el) > 1;
  const cutFault = (el) => {
    const name = nameOf(el);
    if (el.closest(PRESSED) && breaksNow(el)) return `"${name}" breaks into two lines`;
    // Three dots at the end are an honest way to be too long.
    if (getComputedStyle(el).textOverflow === 'ellipsis') return undefined;
    if (isCut(el) || clippedByParent(el, textRect(el))) return `"${name}" is cut`;
    return sticksOut(el) ? `"${name}" sticks out of its box` : undefined;
  };
  /** Words that are cut, that stick out of their box, or that make a button two lines high. */
  const fieldCut = (field) => {
    const box = field.getBoundingClientRect();
    const style = getComputedStyle(field);
    const left = box.left + field.clientLeft;
    const right = left + field.clientWidth - px(style.paddingRight);
    return fieldWords(field).some(
      (word) => word.left < left - 1 || word.left + word.width > right + 1 || word.top + word.height > box.bottom + 1,
    );
  };
  /** Words in boxes of their own that no longer stand in one row. A box that breaks by itself is named by cutFault. */
  const brokenRows = () =>
    pressedBoxes().filter(
      (el) => !hasOwnWords(el) && breaksNow(el) && !textBoxes().some((inner) => el.contains(inner) && breaksNow(inner)),
    );
  const cutWords = () =>
    fieldsOf(document.body)
      .filter(fieldCut)
      .map((field) => ({ key: keyOf(field), says: `"${nameOf(field)}" is cut` }))
      .concat(
        textBoxes().flatMap((el) => {
          const says = cutFault(el);
          return says ? [{ key: keyOf(el), says }] : [];
        }),
        brokenRows().map((el) => ({ key: keyOf(el), says: `"${nameOf(el)}" breaks into two lines` })),
      );
  const keys = new Map();
  const keyOf = (el) => {
    if (!keys.has(el)) keys.set(el, String(keys.size));
    return keys.get(el);
  };
  /** Words that lie on other words. */
  const LAYER = '[role="dialog"], [role="menu"], [data-layer]';
  const isOn = (a, b) => {
    if (a.el.contains(b.el) || b.el.contains(a.el) || a.el.closest(LAYER) !== b.el.closest(LAYER)) return false;
    const wide = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
    const high = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
    return wide > 2 && high > 4;
  };
  const wordsOnWords = () => {
    const boxes = textBoxes().map((el) => ({ el, rect: textRect(el) }));
    return boxes.flatMap((a, i) =>
      boxes
        .slice(i + 1)
        .filter((b) => isOn(a, b))
        .map((b) => ({ key: `${keyOf(a.el)} ${keyOf(b.el)}`, says: `"${nameOf(a.el)}" lies on "${nameOf(b.el)}"` })),
    );
  };
  const painted = (color) => {
    const wanted = String(colorOf(color));
    const buttons = document.querySelectorAll(
      `${PRESSED}, input:is([type="submit"], [type="button"], [type="reset"]), [data-part="button"], [data-part="primary"], [data-part="yes"]`,
    );
    const matches = (value) => String(colorOf(value)) === wanted;
    const coral = (el) => {
      const { backgroundColor, backgroundImage } = getComputedStyle(el);
      if (matches(backgroundColor)) return true;
      const stops = stopsOf(backgroundImage);
      return stops.length > 0 && stops.every(matches);
    };
    const isPainted = (el) => {
      if (el.dataset.part === 'yes' || coral(el)) return true;
      const box = el.getBoundingClientRect();
      return [...el.querySelectorAll('*')].some((child) => {
        const inside = child.getBoundingClientRect();
        // A badge or dot does not paint the face of the button.
        return inside.width * inside.height >= (box.width * box.height) / 2 && isShown(child) && coral(child);
      });
    };
    return [...buttons].filter((el) => isShown(el) && !el.closest(ABSENT) && isPainted(el)).length;
  };
  Object.assign(window.measure, { corners, painted, stretch, cutWords, wordsOnWords });
})();
