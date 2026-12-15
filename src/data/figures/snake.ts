// Copy and numbers for the snake-pixelart figures, from the project's repo: spawn odds in
// models/food.py, scores in controllers/game.py, effect times in config.py.
import type { Locale } from '../../i18n';

const es = {
  board: {
    title: '500 comidas, colocadas por el generador',
    label: 'Tablero de 29 por 15 celdas: cuántas comidas cayeron en cada una',
    group: 'Semilla',
    seed: 'semilla',
    seeds: [2026, 2027, 2028],
    foods: 500,
    key: ['0 comidas', '1', '2', '3 o más'],
  },
  layers: {
    title: 'Las capas, y dónde termina Pygame',
    outer: {
      name: 'usa pygame',
      parts: [
        {
          name: 'controllers/',
          lines: ['game.py: ciclo y estados', 'audio.py: música y efectos'],
        },
        { name: 'views/', lines: ['view.py: solo dibujo'] },
      ],
    },
    rule: 'controllers llama a las reglas, nunca al revés',
    inner: {
      name: 'python puro',
      parts: [
        {
          name: 'models/',
          lines: ['snake.py: movimiento, choques', 'food.py: tipos y posiciones'],
        },
        { name: 'lcg.py', lines: ['el generador aleatorio'] },
        { name: 'persistence/', lines: ['top 5 en ranking.json'] },
      ],
    },
  },
  food: {
    title: 'Seis comidas, cada una con su probabilidad',
    group: 'Situación',
    /** Two sets of odds (%): the game drops the timed foods while an effect is running. */
    states: ['sin efecto', 'con un efecto activo'],
    cols: ['comida', 'probabilidad', 'puntos', 'serpiente'],
    rows: [
      { name: 'normal', odds: [50, 60], points: '+1', effect: 'crece 1' },
      { name: 'acelerar', odds: [15, 0], points: '0', effect: 'crece 1, 5 s al doble' },
      { name: 'frenar', odds: [15, 0], points: '0', effect: 'crece 1, 5 s más lento' },
      { name: 'crecer', odds: [10, 0], points: '0', effect: 'crece de 2 a 4' },
      { name: 'encoger', odds: [7, 15], points: '−1', effect: 'pierde 1 o 2' },
      { name: 'bonus', odds: [3, 25], points: '+3', effect: 'crece 1' },
    ],
    note: 'Con un efecto activo no salen más efectos: suben el bonus y el encoger.',
  },
  states: {
    title: 'Una partida, estado por estado',
    steps: [
      { name: 'menu', text: 'tecla 1', on: true },
      { name: 'game', text: 'choque' },
      { name: 'death', text: 'enter' },
      { name: 'name_input', text: 'enter: guarda el puntaje' },
      { name: 'menu', on: true },
    ],
    note: 'Desde el menú, la tecla 2 abre config y Esc vuelve.',
  },
};

const en: typeof es = {
  board: {
    ...es.board,
    title: '500 foods, placed by the generator',
    label: 'A board of 29 by 15 cells: how many foods landed on each',
    group: 'Seed',
    seed: 'seed',
    key: ['0 foods', '1', '2', '3 or more'],
  },
  layers: {
    title: 'The layers, and where Pygame stops',
    outer: {
      name: 'uses pygame',
      parts: [
        {
          name: 'controllers/',
          lines: ['game.py: loop and states', 'audio.py: music and effects'],
        },
        { name: 'views/', lines: ['view.py: drawing only'] },
      ],
    },
    rule: 'controllers call the rules, never the reverse',
    inner: {
      name: 'pure python',
      parts: [
        { name: 'models/', lines: ['snake.py: movement, crashes', 'food.py: types and positions'] },
        { name: 'lcg.py', lines: ['the random generator'] },
        { name: 'persistence/', lines: ['top 5 in ranking.json'] },
      ],
    },
  },
  food: {
    title: 'Six foods, each with its own odds',
    group: 'Situation',
    states: ['no effect', 'an effect running'],
    cols: ['food', 'odds', 'points', 'snake'],
    rows: [
      { name: 'normal', odds: [50, 60], points: '+1', effect: 'grows 1' },
      { name: 'speed up', odds: [15, 0], points: '0', effect: 'grows 1, 5 s at double speed' },
      { name: 'slow', odds: [15, 0], points: '0', effect: 'grows 1, 5 s slower' },
      { name: 'grow', odds: [10, 0], points: '0', effect: 'grows 2 to 4' },
      { name: 'shrink', odds: [7, 15], points: '−1', effect: 'loses 1 or 2' },
      { name: 'bonus', odds: [3, 25], points: '+3', effect: 'grows 1' },
    ],
    note: 'While an effect runs no other effect spawns: bonus and shrink come up more often.',
  },
  states: {
    title: 'One game, state by state',
    steps: [
      { name: 'menu', text: 'key 1', on: true },
      { name: 'game', text: 'crash' },
      { name: 'death', text: 'enter' },
      { name: 'name_input', text: 'enter: saves the score' },
      { name: 'menu', on: true },
    ],
    note: 'From the menu, key 2 opens config and Esc goes back.',
  },
};

export const snake: Record<Locale, typeof es> = { en, es };
