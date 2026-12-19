// Só para a demonstração: nada é gravado.
let tam = 19;
document.querySelectorAll('[data-letra]').forEach((b) => b.onclick = () => {
  tam = Math.min(26, Math.max(17, tam + Number(b.dataset.letra)));
  document.documentElement.style.fontSize = tam + 'px';
});
const avisar = (t) => { document.querySelector('[role=status]').textContent = t; };
document.querySelectorAll('[data-aviso]').forEach((b) => b.addEventListener('click', () => avisar(b.dataset.aviso)));
