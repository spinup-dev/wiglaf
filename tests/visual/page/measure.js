// Runs in the page, the mockup's and ours alike. It reads what is really drawn: where each box is, its color, its corner, its words.
(() => {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const brush = canvas.getContext('2d', { willReadFrequently: true });
  const known = new Map();
  /** Any way of writing a color becomes red, green, blue and how solid it is, 0 to 255 each. */
  const colorOf = (text) => {
    if (!known.has(text)) {
      brush.clearRect(0, 0, 1, 1);
      brush.fillStyle = '#000';
      brush.fillStyle = text;
      brush.fillRect(0, 0, 1, 1);
      known.set(text, [...brush.getImageData(0, 0, 1, 1).data]);
    }
    return known.get(text);
  };
  const over = (top, below) => {
    const a = top[3] / 255;
    const b = below[3] / 255;
    const out = a + b * (1 - a);
    if (!out) return [0, 0, 0, 0];
    return [0, 1, 2].map((i) => Math.round((top[i] * a + below[i] * b * (1 - a)) / out)).concat(Math.round(out * 255));
  };
  const opacityIn = (style) => {
    let value = Number(style.opacity);
    for (const found of style.filter.matchAll(/opacity\(([^)]+)\)/g)) {
      const text = found[1].trim();
      const amount = text.endsWith('%') ? Number.parseFloat(text) / 100 : Number.parseFloat(text);
      if (Number.isFinite(amount)) value *= amount;
    }
    return value;
  };
  const effectiveOpacity = (el) => {
    let value = 1;
    for (let at = el; at; at = at.parentElement) value *= opacityIn(getComputedStyle(at));
    return value;
  };
  /** The color you see behind the words of a box: its own, on top of what lies below it. */
  const groundOf = (el) => {
    const own = getComputedStyle(el);
    const bg = colorOf(own.backgroundColor);
    let layer = [bg[0], bg[1], bg[2], Math.round(bg[3] * opacityIn(own))];
    for (let at = el.parentElement; at; at = at.parentElement) {
      const style = getComputedStyle(at);
      layer = over(layer, colorOf(style.backgroundColor));
      layer = [layer[0], layer[1], layer[2], Math.round(layer[3] * opacityIn(style))];
    }
    return over(layer, [255, 255, 255, 255]);
  };

  const ABSENT = '[data-part="system"], [data-picture], script, style, template, noscript, svg title, textarea';
  const isShown = (el) => {
    const box = el.getBoundingClientRect();
    if (box.width <= 1 && box.height <= 1 && getComputedStyle(el).overflow === 'hidden') return false;
    return box.width > 0 && box.height > 0 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  };
  /** A text that nobody can see, such as one only for a screen reader, is no bigger than a pixel. */
  const isSeen = (text) => {
    const parent = text.parentElement;
    if (!parent || parent.closest(ABSENT) || !isShown(parent)) return false;
    const range = document.createRange();
    range.selectNodeContents(text);
    const { width, height } = range.getBoundingClientRect();
    return width > 1.5 && height > 1.5;
  };
  const textsOf = (root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) if (isSeen(walker.currentNode)) texts.push(walker.currentNode);
    return texts;
  };
  const fieldsOf = (root) =>
    [root, ...root.querySelectorAll('input, textarea')].filter(
      (el) =>
        el.matches(
          'textarea, input:is([type="text"], [type="search"], [type="email"], [type="url"], [type="tel"], [type="number"], [type="password"], [type="submit"], [type="button"], [type="reset"], :not([type]))',
        ) &&
        !el.closest('[data-picture], [data-part="system"]') &&
        isShown(el),
    );
  /**
   * The room for words in a field, inside its line and its padding. In Chromium the padding of an input belongs to a box within it,
   * so there clientLeft and clientWidth already leave it out, and those of a textarea or a button don't. So neither is used to find where it begins.
   */
  const roomOf = (field) => {
    const style = getComputedStyle(field);
    const box = field.getBoundingClientRect();
    const inset = (side) => px(style[`border${side}Width`]) + px(style[`padding${side}`]);
    // Only a textarea has a bar to scroll with.
    const bar =
      field instanceof HTMLTextAreaElement
        ? field.offsetWidth - field.clientWidth - px(style.borderLeftWidth) - px(style.borderRightWidth)
        : 0;
    return {
      left: box.left + inset('Left'),
      top: box.top + inset('Top'),
      width: box.width - inset('Left') - inset('Right') - bar,
      height: box.height - inset('Top') - inset('Bottom'),
    };
  };
  // A range cannot read the browser's private text node inside a field.
  const fieldWords = (field) => {
    const style = getComputedStyle(field);
    const letters = field.value ? style : getComputedStyle(field, '::placeholder');
    const room = roomOf(field);
    const mirror = document.createElement('span');
    const multiline = field instanceof HTMLTextAreaElement;
    Object.assign(mirror.style, {
      position: 'fixed',
      pointerEvents: 'none',
      opacity: '0',
      margin: '0',
      padding: '0',
      border: 'none',
      left: `${room.left - field.scrollLeft}px`,
      top: `${room.top - field.scrollTop}px`,
      width: `${room.width}px`,
      whiteSpace: multiline ? 'pre-wrap' : 'pre',
      overflowWrap: 'break-word',
      font: letters.font,
      lineHeight: style.lineHeight,
      letterSpacing: letters.letterSpacing,
      wordSpacing: letters.wordSpacing,
      textIndent: letters.textIndent,
      textTransform: letters.textTransform,
      textAlign: style.textAlign,
      direction: style.direction,
      color: letters.color,
    });
    mirror.textContent = field.value || field.placeholder;
    document.body.append(mirror);
    if (!multiline) mirror.style.top = `${room.top + (room.height - mirror.offsetHeight) / 2}px`;
    const words = mirror.firstChild ? eachWord(mirror.firstChild, field) : [];
    mirror.remove();
    return words;
  };
  /** The colors a gradient runs through. A browser writes each as a function: rgb() for a plain one, oklab() or color() for a mixed one. */
  const stopsOf = (image) => image.match(/\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^)]*\)/g) ?? [];
  const paints = (layer) => {
    const style = getComputedStyle(layer);
    if (colorOf(style.backgroundColor)[3] === 255) return true;
    const stops = stopsOf(style.backgroundImage);
    return stops.length > 0 && stops.every((stop) => colorOf(stop)[3] === 255);
  };
  const covered = (el, rect) => {
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    for (const layer of document.elementsFromPoint(x, y)) {
      if (layer === el || layer.contains(el)) break;
      if (paints(layer) && isShown(layer)) return true;
    }
    return false;
  };
  const placeOf = ({ left, top, width, height }) => ({ left, top, width, height });
  /** Each word by itself, wherever it stands: its place, its color and its letters. */
  const eachWord = (text, owner = text.parentElement) => {
    const style = getComputedStyle(text.parentElement);
    const ink = over(colorOf(style.color), groundOf(owner));
    const range = document.createRange();
    return [...text.textContent.matchAll(/\S+/g)].flatMap((found) => {
      range.setStart(text, found.index);
      range.setEnd(text, found.index + found[0].length);
      const place = placeOf(range.getBoundingClientRect());
      if (covered(owner, place)) return [];
      return { name: found[0], ...place, ink, size: px(style.fontSize), weight: Number(style.fontWeight) };
    });
  };
  /** An icon of ours takes the color of the words around it. One of a mockup is a picture with its color written inside. */
  const inkOfIcon = (el) => {
    if (!(el instanceof HTMLImageElement)) return colorOf(getComputedStyle(el).color);
    const [head, body = ''] = el.src.split(',');
    const drawing = head.includes('base64') ? atob(body) : decodeURIComponent(body);
    return colorOf(/(?:fill|stroke)="(#[0-9a-f]{6})"/i.exec(drawing)?.[1] ?? '#000');
  };
  const iconsOf = (root) =>
    [...root.querySelectorAll('[data-icon]')]
      .filter((el) => !el.closest(ABSENT) && isShown(el))
      .map((el) => ({
        name: `the icon ${el.dataset.icon}`,
        ...placeOf(el.getBoundingClientRect()),
        ink: inkOfIcon(el),
      }));
  const px = (text) => Math.round(Number.parseFloat(text) * 10) / 10 || 0;
  const SIDES = ['Top', 'Right', 'Bottom', 'Left'];
  const CORNERS = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'];
  const hasOwnWords = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const boxOf = (el) => {
    const { left, top, width, height } = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    const most = Math.min(width, height) / 2;
    const line = SIDES.map((side) => ({
      wide: style[`border${side}Style`] === 'none' ? 0 : px(style[`border${side}Width`]),
      color: style[`border${side}Color`],
    }));
    return {
      name: el.dataset.part ?? '',
      left,
      top,
      width,
      height,
      // A corner bigger than half the box is a round end, whatever number stands there.
      corners: CORNERS.map((corner) => {
        const value = style[`border${corner}Radius`];
        return Math.min(most, value.endsWith('%') ? (most * 2 * Number.parseFloat(value)) / 100 : px(value));
      }),
      ground: groundOf(el),
      isPicture: style.backgroundImage !== 'none',
      gradient: style.backgroundImage.includes('gradient') ? style.backgroundImage : undefined,
      opacity: effectiveOpacity(el),
      lines: line.map((l) =>
        l.wide && colorOf(l.color)[3] ? [l.wide, ...over(colorOf(l.color), groundOf(el)).slice(0, 3)] : [0, 0, 0, 0],
      ),
      ink: hasOwnWords(el) ? over(colorOf(style.color), groundOf(el)) : null,
      type: hasOwnWords(el)
        ? {
            size: px(style.fontSize),
            weight: Number(style.fontWeight),
            family: style.fontFamily.split(',')[0].replaceAll(/["']/g, ''),
          }
        : null,
    };
  };
  /** Every box with a name, in the order you read. */
  const look = (root = document.body) => {
    const words = [...textsOf(root).flatMap((text) => eachWord(text)), ...fieldsOf(root).flatMap(fieldWords)];
    return {
      boxes: [...root.querySelectorAll('[data-part]')]
        .filter((el) => el.dataset.part !== 'system' && !el.parentElement?.closest(ABSENT) && isShown(el))
        .map(boxOf),
      words: words.map((word) => word.name),
      things: [...words, ...iconsOf(root)],
    };
  };
  /** One part by itself: the box, and the boxes in it, counted from its own corner. */
  const lookAt = (el) => {
    const { boxes, words, things } = look(el);
    const own = { ...boxOf(el), name: 'the part itself' };
    const from = ({ left, top }) => ({ left: left - own.left, top: top - own.top });
    const moved = (list) => list.map((one) => ({ ...one, ...from(one) }));
    return { boxes: moved([own, ...boxes]), words, things: moved(things) };
  };

  const numbers = (style) => {
    const own = (text) => (text === 'none' ? [] : text.split(' ').map(Number.parseFloat));
    const [tx = 0, ty = 0] = own(style.translate);
    const [turn = 0] = own(style.rotate);
    const [sx = 1, sy = sx] = own(style.scale);
    const m = new DOMMatrix()
      .translate(tx, ty)
      .rotate(turn)
      .scale(sx, sy)
      .multiply(new DOMMatrix(style.transform === 'none' ? undefined : style.transform));
    return {
      x: m.e,
      y: m.f,
      sx: Math.hypot(m.a, m.b),
      sy: Math.hypot(m.c, m.d),
      turn: (Math.atan2(m.b, m.a) * 180) / Math.PI,
    };
  };
  /** Each part that moves, as it is now. Places are counted from the corner of the scene. */
  const moving = (attribute = 'data-move') => {
    const scene = (document.querySelector('[data-scene]') ?? document.body).getBoundingClientRect();
    const out = {};
    for (const el of document.querySelectorAll(`[${attribute}]`)) {
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      const shown =
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
      const name = el.getAttribute(attribute);
      out[name] ??= [];
      const inside = [];
      for (let at = el.parentElement?.closest(`[${attribute}]`); at; at = at.parentElement?.closest(`[${attribute}]`))
        inside.push(at.getAttribute(attribute));
      out[name].push({
        inside,
        shown,
        opacity: Number(style.opacity),
        ...numbers(style),
        left: box.left - scene.left,
        top: box.top - scene.top,
        w: box.width,
        h: box.height,
        corner: px(style.borderTopLeftRadius),
        fill: colorOf(style.backgroundColor),
        ink: colorOf(style.color),
        line: colorOf(style.borderTopColor),
        text: el.textContent.trim(),
      });
    }
    return out;
  };
  window.measure = { look, lookAt, moving };
  // For rules.js, which comes after this file.
  window.read = { ABSENT, SIDES, fieldsOf, fieldWords, roomOf, boxOf, colorOf, hasOwnWords, isShown, px, stopsOf };
})();
