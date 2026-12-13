'use strict'

// As transmissões são fictícias. A frequência é medida em MHz.
const stations = [
  {
    id: 'FP-01',
    frequency: 89.3,
    name: 'Farol sem mar',
    symbol: '✦',
    color: '#e9c78d',
    type: 'BALIZA / COSTA DESCONHECIDA',
    description:
      'O farol continua aceso, mesmo depois que o oceano desapareceu. Toda noite, alguém registra no diário a chegada de um navio que nunca chega.',
    fragment: 'A luz ainda espera por alguém.',
    tone: 196,
  },
  {
    id: 'FP-02',
    frequency: 93.7,
    name: 'Estação das chuvas',
    symbol: '☂',
    color: '#a7d9df',
    type: 'METEOROLOGIA / CIDADE SUBMERSA',
    description:
      'Uma locutora anuncia a previsão do tempo para uma cidade que vive debaixo d’água. Hoje, pela primeira vez em quarenta anos, existe chance de céu aberto.',
    fragment: 'Amanhã talvez não chova.',
    tone: 261.63,
  },
  {
    id: 'FP-03',
    frequency: 97.5,
    name: 'Jardim de Saturno',
    symbol: '✳',
    color: '#d6f29a',
    type: 'BOTÂNICA / ÓRBITA EXTERNA',
    description:
      'Um jardineiro transmite instruções para cultivar plantas na ausência de gravidade. Ele pede que ninguém regue as flores durante um eclipse.',
    fragment: 'Até no vazio, algo floresce.',
    tone: 329.63,
  },
  {
    id: 'FP-04',
    frequency: 102.1,
    name: 'Museu do amanhã',
    symbol: '◈',
    color: '#ddb9ef',
    type: 'ARQUIVO / TEMPO INDETERMINADO',
    description:
      'O museu exibe objetos que ainda não foram inventados. A peça mais visitada é uma fotografia da última pessoa que entrará naquela sala.',
    fragment: 'O futuro também deixa vestígios.',
    tone: 392,
  },
  {
    id: 'FP-05',
    frequency: 106.4,
    name: 'Último trem lunar',
    symbol: '☾',
    color: '#e7a79a',
    type: 'TRÂNSITO / LINHA SELENE',
    description:
      'A plataforma está vazia, mas o alto-falante insiste: o último trem para a Terra parte em cinco minutos. O aviso se repete há décadas.',
    fragment: 'Ainda existe uma passagem de volta.',
    tone: 146.83,
  },
]
const STORAGE_KEY = 'frequencias-perdidas-v1'
const $ = (id) => document.getElementById(id)
const frequencyInput = $('frequency')
let frequency = Number(frequencyInput.value)
let activeStation = null
let strength = 0
let captured = loadArchive()
let scanTimer = null
let audio = null
let audioEnabled = false
let audioPending = false
let previousStationId = undefined
let persistenceAvailable = true

function loadArchive() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
    return new Set(
      Array.isArray(saved)
        ? saved.filter((id) => stations.some((s) => s.id === id))
        : [],
    )
  } catch {
    return new Set()
  }
}
function saveArchive() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...captured]))
    persistenceAvailable = true
  } catch {
    persistenceAvailable = false
  }
}
function announce(message) {
  $('feedback').textContent =
    message +
    (persistenceAvailable
      ? ''
      : ' O navegador não permitiu salvar o progresso.')
}

// Um sinal fica mais forte conforme o dial se aproxima de uma estação.
function getSignal(value) {
  const nearest = stations.reduce((best, station) =>
    Math.abs(station.frequency - value) < Math.abs(best.frequency - value)
      ? station
      : best,
  )
  const distance = Math.abs(nearest.frequency - value)
  return {
    strength: Math.round(100 * Math.exp(-Math.pow(distance / 0.65, 2))),
    station: distance <= 0.15 ? nearest : null,
  }
}
function setFrequency(value) {
  frequency = Math.round(Math.min(108, Math.max(88, value)) * 10) / 10
  frequencyInput.value = String(frequency)
  frequencyInput.style.setProperty(
    '--fill',
    `${((frequency - 88) / 20) * 100}%`,
  )
  $('frequencyValue').textContent = frequency.toFixed(1)
  frequencyInput.setAttribute(
    'aria-valuetext',
    `${frequency.toFixed(1).replace('.', ',')} megahertz`,
  )
  const signal = getSignal(frequency)
  strength = signal.strength
  activeStation = signal.station
  $('signalState').textContent = activeStation
    ? 'SINAL IDENTIFICADO'
    : strength >= 30
      ? 'SINAL PRÓXIMO'
      : 'BUSCANDO SINAL'
  $('signalLed').classList.toggle('locked', Boolean(activeStation))
  $('signalMeter').setAttribute('aria-valuenow', String(strength))
  $('signalPercent').textContent = `${strength}%`
  ;[...$('signalMeter').children].forEach((bar, index) =>
    bar.classList.toggle('on', index < Math.round(strength / 5)),
  )
  if ((activeStation?.id || null) !== previousStationId) {
    renderStation()
    previousStationId = activeStation?.id || null
  }
  renderCaptureButton()
  updateAudio()
  drawWave(0)
}
function renderStation() {
  const s = activeStation
  $('stationCode').textContent = s?.id || 'SEM ID'
  $('stationKicker').textContent = s?.type || 'NENHUMA TRANSMISSÃO IDENTIFICADA'
  $('stationName').textContent = s?.name || 'Entre estações'
  $('stationDescription').textContent =
    s?.description ||
    'O silêncio também tem uma frequência. Mova o seletor até encontrar um sinal suficientemente forte.'
  $('stationSymbol').textContent = s?.symbol || '✳'
  $('stationArt').classList.toggle('found', Boolean(s))
  $('stationArt').style.setProperty('--station-color', s?.color || '#90a78c')
}
function renderCaptureButton() {
  const alreadyCaptured = activeStation && captured.has(activeStation.id)
  const button = $('captureButton')
  button.disabled = !activeStation || Boolean(alreadyCaptured)
  button.firstChild.textContent = alreadyCaptured
    ? 'Fragmento arquivado '
    : 'Arquivar fragmento '
}
function renderArchive() {
  const grid = $('archiveGrid')
  grid.replaceChildren()
  stations.forEach((s, index) => {
    const unlocked = captured.has(s.id)
    const card = document.createElement('article')
    card.className = `fragment${unlocked ? ' unlocked' : ''}`
    card.style.setProperty('--fragment-color', s.color)
    // Todos os textos vêm da lista fixa de estações, não de entrada do usuário.
    card.innerHTML = `<div class="fragment-top"><span>REG. 0${index + 1}</span><span>${unlocked ? '✓' : '—'}</span></div><div class="fragment-icon" aria-hidden="true">${unlocked ? s.symbol : '·'}</div><h3>${unlocked ? s.name : 'Sinal desconhecido'}</h3><p>${unlocked ? s.fragment : 'Aguardando descoberta.'}</p>`
    if (unlocked) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'text-btn'
      button.textContent = `${s.frequency.toFixed(1)} MHz ↗`
      button.setAttribute(
        'aria-label',
        `Sintonizar ${s.name}, ${s.frequency.toFixed(1)} MHz`,
      )
      button.addEventListener('click', () => {
        stopScan()
        setFrequency(s.frequency)
        frequencyInput.focus()
      })
      card.append(button)
    }
    grid.append(card)
  })
  $('archiveCount').textContent =
    `${String(captured.size).padStart(2, '0')} / ${String(stations.length).padStart(2, '0')}`
  $('archiveProgress').style.width =
    `${(captured.size / stations.length) * 100}%`
  $('archiveNote').textContent =
    captured.size === stations.length
      ? 'Arquivo completo. Você encontrou todas as transmissões impossíveis.'
      : 'Cinco transmissões estão escondidas nesta faixa. Você não precisa encontrá-las em ordem.'
  $('resetButton').hidden = captured.size === 0
}
function captureStation() {
  if (!activeStation || captured.has(activeStation.id)) return
  captured.add(activeStation.id)
  saveArchive()
  renderArchive()
  renderCaptureButton()
  announce(
    captured.size === stations.length
      ? 'Arquivo completo! Todas as cinco transmissões foram descobertas.'
      : `Fragmento de ${activeStation.name} arquivado.`,
  )
}
function stopScan() {
  if (scanTimer !== null) clearInterval(scanTimer)
  scanTimer = null
  $('scanButton').innerHTML = '<span aria-hidden="true">↗</span> Buscar sinal'
}
function scan() {
  if (scanTimer !== null) {
    stopScan()
    announce('Busca interrompida.')
    return
  }
  const target =
    stations.find((s) => s.frequency > frequency + 0.15) || stations[0]
  $('scanButton').textContent = 'Parar busca'
  announce('Buscando a próxima transmissão…')
  // A busca segue em ordem crescente e retorna ao início ao passar de 108 MHz.
  scanTimer = setInterval(() => {
    let next = Math.round((frequency + 0.4) * 10) / 10
    if (next > 108) next = 88
    const targetInRange =
      target.frequency > frequency && target.frequency <= next
    if (targetInRange) {
      setFrequency(target.frequency)
      stopScan()
      announce(`Transmissão localizada: ${target.name}.`)
    } else setFrequency(next)
  }, 38)
}

// O traçado é uma simulação visual, não a leitura de uma antena real.
function drawWave(time) {
  const t = time / 1000
  const clarity = strength / 100
  let d = ''
  for (let x = 0; x <= 640; x += 4) {
    const noise = Math.sin(x * 1.97 + t * 13) * Math.cos(x * 0.71 - t * 8) * 11
    const carrier =
      Math.sin(x * 0.077 + t * 5) * (19 + 8 * Math.sin(x * 0.012 - t))
    const y = 45 + noise * (1 - clarity) + carrier * clarity
    d += `${x === 0 ? 'M' : 'L'}${x} ${y.toFixed(1)} `
  }
  $('wavePath').setAttribute('d', d)
}
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
function animate(time) {
  if (!reducedMotion.matches && !document.hidden) drawWave(time)
  requestAnimationFrame(animate)
}

// Áudio sintetizado localmente com Web Audio, somente após ação explícita.
function createAudio() {
  const AudioContext = window.AudioContext || window.webkitAudioContext
  if (!AudioContext) throw new Error('Web Audio indisponível')
  const ctx = new AudioContext()
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  const noise = ctx.createBufferSource()
  noise.buffer = buffer
  noise.loop = true
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 1150
  const noiseGain = ctx.createGain()
  noiseGain.gain.value = 0
  noise.connect(filter).connect(noiseGain).connect(master)
  const tone = ctx.createOscillator()
  tone.type = 'sine'
  tone.frequency.value = 196
  const toneGain = ctx.createGain()
  toneGain.gain.value = 0
  tone.connect(toneGain).connect(master)
  const harmony = ctx.createOscillator()
  harmony.type = 'sine'
  harmony.frequency.value = 294
  const harmonyGain = ctx.createGain()
  harmonyGain.gain.value = 0
  harmony.connect(harmonyGain).connect(master)
  noise.start()
  tone.start()
  harmony.start()
  return { ctx, master, noiseGain, tone, toneGain, harmony, harmonyGain }
}
function updateAudio() {
  if (!audio) return
  const now = audio.ctx.currentTime
  const s = strength / 100
  const base = activeStation?.tone || 160 + frequency * 2
  audio.master.gain.setTargetAtTime(audioEnabled ? 0.16 : 0, now, 0.05)
  audio.noiseGain.gain.setTargetAtTime(0.45 * (1 - s) + 0.025, now, 0.06)
  audio.tone.frequency.setTargetAtTime(base, now, 0.08)
  audio.harmony.frequency.setTargetAtTime(base * 1.5, now, 0.08)
  audio.toneGain.gain.setTargetAtTime(s * 0.18, now, 0.06)
  audio.harmonyGain.gain.setTargetAtTime(s * 0.07, now, 0.06)
}
async function toggleAudio() {
  if (audioPending) return
  audioPending = true
  try {
    if (!audio) audio = createAudio()
    if (!audioEnabled) {
      await audio.ctx.resume()
      audioEnabled = true
    } else audioEnabled = false
    $('audioButton').setAttribute('aria-pressed', String(audioEnabled))
    $('audioLabel').textContent = audioEnabled ? 'Som ligado' : 'Som desligado'
    updateAudio()
  } catch {
    announce(
      'O áudio não está disponível neste navegador. Você pode continuar explorando sem som.',
    )
  } finally {
    audioPending = false
  }
}

frequencyInput.addEventListener('input', () => {
  stopScan()
  setFrequency(Number(frequencyInput.value))
})
$('previousButton').addEventListener('click', () => {
  stopScan()
  setFrequency(frequency - 0.1)
})
$('nextButton').addEventListener('click', () => {
  stopScan()
  setFrequency(frequency + 0.1)
})
$('scanButton').addEventListener('click', scan)
$('captureButton').addEventListener('click', captureStation)
$('audioButton').addEventListener('click', toggleAudio)
$('resetButton').addEventListener('click', () => {
  if (!window.confirm('Apagar todos os fragmentos encontrados?')) return
  captured.clear()
  saveArchive()
  renderArchive()
  renderCaptureButton()
  announce('Arquivo limpo. Você pode começar uma nova exploração.')
})
for (let i = 0; i < 20; i++)
  $('signalMeter').append(document.createElement('span'))
// Verifica a disponibilidade do armazenamento sem alterar o conteúdo salvo.
try {
  localStorage.getItem(STORAGE_KEY)
} catch {
  persistenceAvailable = false
  announce('O progresso ficará disponível apenas nesta sessão.')
}
renderArchive()
setFrequency(frequency)
requestAnimationFrame(animate)
