export const petShapes = {
  kitten: {
    ears: 'M20 37 15 7 37 24M59 24 81 7 76 39',
    face: 'M27 55h-9m12 9-10 3m46-12h12m-15 9 12 3M43 65l5 4 5-4',
    tail: 'M86 112q35-7 24-37',
  },
  puppy: {
    ears: 'M27 25 9 22 9 59 24 51M69 25l18-3v37l-15-8',
    face: 'M37 64q11 15 22 0M43 59h10l-5 7z',
    tail: 'M86 113q26 0 23-20',
  },
  hamster: {
    ears: 'M26 30C8 33 8 7 25 10l9 15M62 25l9-15c17-3 17 23-1 20',
    face: 'M26 64h8m28 0h8M43 60l5 4 5-4M43 69v7h10v-7',
    tail: 'M88 115h7',
  },
  fox: {
    ears: 'M22 37 13 6 40 25M56 25 83 6 74 37',
    face: 'M22 53l26 26 26-26M42 62h12l-6 7z',
    tail: 'M84 113q33 2 26-37l-19 17',
  },
  piglet: {
    ears: 'M28 28 10 17l4 30M68 28l18-11-4 30',
    face: 'M35 60q13-8 26 0v13q-13 8-26 0zM42 64v5m12-5v5',
    tail: 'M88 112q27-19 22-1-5 12-11-1',
  },
  bunny: {
    ears: 'M30 29C10-6 28-5 40 26M56 26C68-5 86-6 66 29',
    face: 'M43 59l5 5 5-5M43 68v9h10v-9',
    tail: 'M88 112q24-12 16 8',
  },
  hippo: {
    ears: 'M29 29C9 31 13 11 25 16M67 29c20 2 16-18 4-13',
    face: 'M23 57q25-14 50 0v16q-25 13-50 0zM33 61v3m30-3v3',
    tail: 'M88 113l18-7',
  },
  dragon: {
    ears: 'M24 31 13 8l24 16M59 24 83 8 72 31M42 24l6-17 6 17',
    face: 'M27 62l9 8 12-4 12 4 9-8M36 68v7m24-7v7',
    tail: 'M84 113q25 16 29-12l-9-3',
  },
} as const
export type PetSpecies = keyof typeof petShapes
