import { describe, expect, it } from 'vitest';
import { typeOf } from './file-kinds.ts';

const bytes = (text: string): Uint8Array => Buffer.from(text, 'latin1');
const PNG = bytes('\x89PNG\r\n\x1a\n\0\0\0\rIHDR');
const WEBP = bytes('RIFF\x10\0\0\0WEBPVP8 ');
const ZIP = bytes('PK\x03\x04\x14\0\0\0');
const OLD = bytes('\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1\0\0');
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const ANY = 'application/octet-stream';
const PAGE = bytes('<!doctype html><script>alert(1)</script>');
const DRAWING = bytes('<?xml version="1.0"?><!-- a logo --><svg xmlns="http://www.w3.org/2000/svg"></svg>');

describe('typeOf', () => {
  it.each<[name: string, type: string, body: Uint8Array, is: string]>([
    ['logo.png', 'image/png', PNG, 'image/png'],
    ['logo', ANY, PNG, 'image/png'],
    ['from the web.jpg', 'image/jpeg', WEBP, 'image/webp'],
    ['offer.docx', DOCX, ZIP, DOCX],
    ['offer.docx', ANY, ZIP, DOCX],
    ['all.zip', 'application/x-zip-compressed', ZIP, 'application/zip'],
    ['old.xls', 'application/vnd.ms-excel', OLD, 'application/vnd.ms-excel'],
    ['mail.msg', ANY, OLD, ANY],
    ['guests.csv', 'application/vnd.ms-excel', bytes('name,city\r\nJos\xe9,Pune'), 'text/csv'],
    ['guests.csv', 'text/csv', bytes('\xff\xfen\0a\0m\0e\0'), 'text/csv'],
    ['notes.md', 'text/plain', bytes('# Hi'), 'text/markdown'],
    ['code.ts', 'video/mp2t', bytes('const a = 1;'), 'text/plain'],
    ['page.html', 'text/html', PAGE, 'text/html'],
    ['page.txt', 'text/plain', PAGE, 'text/plain'],
    ['logo.svg', 'image/svg+xml', DRAWING, 'image/svg+xml'],
    ['empty.txt', 'text/plain', bytes(''), 'text/plain'],
    ['plan.fig', ANY, bytes('\x01\x02\x03'), ANY],
  ])('%s sent as %s is kept as what it is', (name, type, body, is) => {
    expect(typeOf(name, type, body)).toBe(is);
  });

  it.each<[name: string, type: string, body: Uint8Array]>([
    ['logo.png', 'image/png', PAGE],
    ['logo.svg', 'image/svg+xml', PAGE],
    ['logo.PNG', ANY, bytes('')],
    ['page.html', 'image/png', PAGE],
    ['notes.txt', 'text/plain', PNG],
    ['offer.docx', DOCX, PAGE],
    ['offer.pdf', 'application/pdf', ZIP],
    ['photo.png', 'application/pdf', PNG],
    ['tool', 'image/png', bytes('MZ\x90\0')],
  ])('%s sent as %s says something it is not', (name, type, body) => {
    expect(typeOf(name, type, body)).toBeNull();
  });
});
