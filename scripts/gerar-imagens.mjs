// Gera as imagens leves do login em WebP: o mosaico de floresta do Pará.
// Uso: node scripts/gerar-imagens.mjs
import sharp from 'sharp'
import { readFile } from 'node:fs/promises'


// Mosaico: cada município numa cor da escala de resultado, desfocado, como uma cena vista do alto
const malha = JSON.parse(await readFile('src/assets/pa-municipios.json', 'utf8'))
const tons = ['#e8684a', '#f0a04b', '#f3c95c', '#8fcf8a', '#3fae95', '#2f86c8', '#0066cc', '#5fb0e8']
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
const caminhos = Object.entries(malha.municipios).map(([cod, d]) => `<path d="${d}" fill="${tons[hash(cod) % tons.length]}"/>`).join('')
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${malha.largura} ${malha.altura}" width="${malha.largura}" height="${malha.altura}"><rect width="100%" height="100%" fill="#eaf2fb"/>${caminhos}</svg>`
await sharp(Buffer.from(svg)).blur(6).resize(900).webp({ quality: 62 }).toFile('public/img/para-mosaico.webp')

for (const f of ['para-mosaico']) console.log(f, (await sharp(`public/img/${f}.webp`).metadata()).size, 'bytes')
