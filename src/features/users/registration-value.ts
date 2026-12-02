export function registrationValue(field: string, value: string, previous = '') {
  if (field === 'phone' || field === 'alternate_phone') {
    const digits = value
      .replace(/^\+91(?=[\s\d-]*$)/, '')
      .replace(/[\s-]/g, '');
    return /^(?:[6-9][0-9]{0,9})?$/.test(digits) ? digits : previous;
  }
  if (field === 'pin_code')
    return /^[0-9]{0,6}$/.test(value) ? value : previous;
  if (field === 'username')
    return /^[A-Za-z0-9_.@+-]{0,160}$/.test(value) ? value : previous;
  if (field === 'email')
    return !/\s|@.*@/.test(value) && value.length <= 254 ? value : previous;
  if (['name', 'state', 'city'].includes(field)) {
    const allowed =
      field === 'city' ? /^[\p{L}\p{M}\p{N} .'’-]*$/u : /^[\p{L}\p{M} .'’-]*$/u;
    return allowed.test(value) ? value : previous;
  }
  if (field === 'pan' || field === 'gst') {
    const mask = field === 'pan' ? 'LLLLLDDDDL' : 'DDLLLLLDDDDLEXA';
    const slots = {
      L: /[A-Z]/,
      D: /[0-9]/,
      E: /[1-9A-Z]/,
      X: /Z/,
      A: /[A-Z0-9]/,
    };
    if (!/^[a-z0-9]*$/i.test(value)) return previous;
    const upper = value.toUpperCase();
    // Permit deletion inside a complete identifier so the user can repair that position.
    if (upper.length < previous.length && previous.includes(upper))
      return upper;
    if (upper.length < previous.length) {
      let i = 0;
      while (i < upper.length && upper[i] === previous[i]) i++;
      if (previous.endsWith(upper.slice(i))) return upper;
    }
    return upper.length <= mask.length &&
      [...upper].every((c, i) => slots[mask[i] as keyof typeof slots].test(c))
      ? upper
      : previous;
  }
  return value;
}
