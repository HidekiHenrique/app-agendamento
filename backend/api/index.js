// Função da Vercel: repassa todas as requisições para a API Nest já compilada
// (dist/, gerado pelo buildCommand do vercel.json). Ficar em JS, e não em TS,
// garante que o código passe pelo mesmo tsc do build local (decorators do Nest).
module.exports = require('../dist/serverless').default;
