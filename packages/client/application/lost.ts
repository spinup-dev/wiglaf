/** What was asked went out, or didn't, and no answer came. Nobody knows which. */
export class Lost extends Error {
  constructor() {
    super('no answer came');
    this.name = 'Lost';
  }
}
