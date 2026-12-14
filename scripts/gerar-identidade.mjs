// Gera os arquivos que o app usa a partir do pacote do designer (id-visual/).
// Rode `npm run identidade` quando o pacote mudar ou ao criar um ícone novo.
// Não edite os arquivos gerados à mão.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const pacote = "id-visual/fut-quarta-idv";
// Ícones criados por nós (não existem no pacote), seguindo a seção "Ícones de apoio".
const extras = "src/identidade/icones";
const saida = "public/identidade";
mkdirSync(saida, { recursive: true });

const icones = [`${pacote}/icones`, extras]
  .flatMap((dir) =>
    readdirSync(dir)
      .filter((f) => f.endsWith(".svg"))
      .map((f) => ({ nome: f.slice(0, -4), svg: readFileSync(`${dir}/${f}`, "utf8") })),
  )
  .sort((a, b) => a.nome.localeCompare(b.nome));

const simbolos = icones.map(({ nome, svg }) => {
  const miolo = svg.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  return `<symbol id="${nome}" viewBox="0 0 24 24">${miolo}</symbol>`;
});
writeFileSync(
  `${saida}/icones.svg`,
  `<svg xmlns="http://www.w3.org/2000/svg">\n${simbolos.join("\n")}\n</svg>\n`,
);

writeFileSync(
  "src/components/icone-nomes.ts",
  `// Gerado por scripts/gerar-identidade.mjs. Não edite.\nexport type NomeIcone =\n${icones
    .map((i) => `  | "${i.nome}"`)
    .join("\n")};\n`,
);

const copias = {
  "logo/logo-branco.svg": `${saida}/logo-branco.svg`,
  "logo/logo-musgo.svg": `${saida}/logo-musgo.svg`,
  "icone/icone.svg": `${saida}/icone.svg`,
  "icone/q-branco.svg": `${saida}/q-branco.svg`,
  "icone/icone-512.png": `${saida}/icone-512.png`,
  "icone/icone-android-maskable-512.png": `${saida}/icone-android-maskable-512.png`,
  "icone/icone-32.png": "src/app/icon.png",
  "icone/icone-180.png": "src/app/apple-icon.png",
};
for (const [de, para] of Object.entries(copias)) copyFileSync(`${pacote}/${de}`, para);

// favicon.ico: é o endereço que o navegador procura por conta própria (e guarda em cache).
// O Next exige PNG com canal alfa dentro do .ico (sharp já vem instalado com o Next).
const png = await sharp(`${pacote}/icone/icone-32.png`).ensureAlpha().png().toBuffer();
const ico = Buffer.alloc(22);
ico.writeUInt16LE(1, 2); // tipo: ícone
ico.writeUInt16LE(1, 4); // uma imagem
ico.writeUInt8(32, 6); // largura
ico.writeUInt8(32, 7); // altura
ico.writeUInt16LE(1, 10); // planos
ico.writeUInt16LE(32, 12); // bits por pixel
ico.writeUInt32LE(png.length, 14);
ico.writeUInt32LE(ico.length, 18); // onde o PNG começa
writeFileSync("src/app/favicon.ico", Buffer.concat([ico, png]));

console.log(`${icones.length} ícones, logo e ícones do app gerados.`);
