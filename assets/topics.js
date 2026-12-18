const topics = document.querySelector('#topics')
const stories = Array.from(document.querySelectorAll('.story'))
for (const [key, name] of Object.entries({all:'All', cfd:'CFD',ml:'Machine learning',maintenance:'Maintenance'})) {
  const matches = stories.filter(card => key === 'all' || (card.dataset.topics || '').split(' ').includes(key))
  if (!matches.length) continue
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = name + ' (' + matches.length + ')'
  button.setAttribute('aria-pressed', String(key === 'all'))
  button.addEventListener('click', () => {
    for (const other of topics.children) other.setAttribute('aria-pressed', String(other === button))
    for (const story of stories) story.hidden = !matches.includes(story)
  })
  topics.append(button)
}
topics.hidden = false
