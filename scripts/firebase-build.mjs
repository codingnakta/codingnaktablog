import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { readEntries } from '../lib/content.mjs';

for (const dir of ['hosting', 'functions/site']) {
  rmSync(dir, { recursive:true, force:true });
  mkdirSync(dir, {recursive:true});
}
cpSync('out', 'functions/site', {recursive:true});
cpSync('out/_next/static', 'hosting/_next/static', {recursive:true});
cpSync('out/login', 'hosting/login', {recursive:true});
cpSync('public/assets', 'hosting/assets', {recursive:true});
writeFileSync('functions/seeds.json', JSON.stringify(readEntries('posts')));
