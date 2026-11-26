// Catálogo de especies y razas para el formulario de consulta.
// Cada especie tiene su lista de razas ordenada alfabéticamente (se ordena al exportar).

const RAZAS_BASE: Record<string, string[]> = {
  Perro: [
    'Mestizo', 'Affenpinscher', 'Airedale Terrier', 'Akita Americano', 'Akita Inu', 'Alaskan Malamute',
    'American Bully', 'American Staffordshire Terrier', 'Basenji', 'Basset Hound', 'Beagle',
    'Bearded Collie', 'Bedlington Terrier', 'Bichón Frisé', 'Bichón Habanero', 'Bichón Maltés',
    'Bloodhound', 'Bobtail (Old English Sheepdog)', 'Bóxer', 'Border Collie', 'Border Terrier',
    'Borzoi', 'Boston Terrier', 'Boyero de Berna', 'Braco Alemán', 'Braco de Weimar', 'Bull Terrier',
    'Bulldog Americano', 'Bulldog Francés', 'Bulldog Inglés', 'Bullmastiff', 'Cairn Terrier',
    'Cane Corso', 'Caniche (Poodle) Toy', 'Caniche (Poodle) Mini', 'Caniche (Poodle) Mediano',
    'Caniche (Poodle) Gigante', 'Cavalier King Charles Spaniel', 'Chihuahua', 'Chow Chow',
    'Cocker Spaniel Americano', 'Cocker Spaniel Inglés', 'Collie', 'Crestado Chino', 'Dálmata',
    'Dachshund (Salchicha)', 'Doberman', 'Dogo Argentino', 'Dogo de Burdeos', 'Fila Brasileiro',
    'Fox Terrier', 'Galgo Español', 'Galgo Inglés (Greyhound)', 'Golden Retriever', 'Gran Danés',
    'Husky Siberiano', 'Jack Russell Terrier', 'Labrador Retriever', 'Labradoodle', 'Lhasa Apso',
    'Malinois (Pastor Belga)', 'Mastín Español', 'Mastín Napolitano', 'Mastín Tibetano',
    'Pastor Alemán', 'Pastor Australiano', 'Pastor Belga', 'Pastor Blanco Suizo', 'Pastor de Shetland',
    'Pequinés', 'Perro sin pelo del Perú', 'Pinscher Miniatura', 'Pit Bull Terrier', 'Pointer',
    'Pomerania', 'Presa Canario', 'Pug (Carlino)', 'Rhodesian Ridgeback', 'Rottweiler', 'Samoyedo',
    'San Bernardo', 'Schnauzer Gigante', 'Schnauzer Mediano', 'Schnauzer Miniatura', 'Setter Irlandés',
    'Shar Pei', 'Shiba Inu', 'Shih Tzu', 'Spitz Alemán', 'Springer Spaniel Inglés',
    'Staffordshire Bull Terrier', 'Terranova', 'Vizsla', 'West Highland White Terrier', 'Whippet',
    'Xoloitzcuintle', 'Yorkshire Terrier', 'Corgi Galés de Pembroke', 'Coton de Tuléar',
    'Bichón Boloñés', 'Papillón', 'Pastor Catalán', 'Pastor Maremmano', 'Leonberger', 'Kuvasz',
    'Komondor', 'Keeshond', 'Scottish Terrier', 'Weimaraner', 'Teckel de pelo largo', 'Maltipoo',
    'Cockapoo', 'Pomsky', 'Pastor Holandés', 'Perro de Agua Español', 'Podenco', 'Ratonero Bodeguero',
  ],
  Gato: [
    'Mestizo (Doméstico pelo corto)', 'Doméstico pelo largo', 'Abisinio', 'American Curl',
    'American Shorthair', 'Angora Turco', 'Azul Ruso', 'Balinés', 'Bengalí', 'Birmano', 'Bombay',
    'British Longhair', 'British Shorthair', 'Burmés', 'Chartreux', 'Cornish Rex', 'Devon Rex',
    'Exótico de pelo corto', 'Habana Brown', 'Himalayo', 'Korat', 'LaPerm', 'Maine Coon', 'Manx',
    'Mau Egipcio', 'Munchkin', 'Noruego del Bosque', 'Ocicat', 'Oriental', 'Persa', 'Ragamuffin',
    'Ragdoll', 'Sagrado de Birmania', 'Savannah', 'Scottish Fold', 'Selkirk Rex', 'Siamés',
    'Siberiano', 'Singapura', 'Snowshoe', 'Somalí', 'Sphynx (Esfinge)', 'Tonkinés', 'Toyger',
    'Van Turco', 'Bosque de Noruega', 'Highlander', 'Chausie', 'Lykoi', 'Peterbald',
  ],
  Conejo: [
    'Mestizo', 'Belier (Lop)', 'Belier Holandés (Mini Lop)', 'Belier Inglés', 'Cabeza de León',
    'Californiano', 'Enano Holandés (Netherland Dwarf)', 'Gigante de Flandes', 'Hotot', 'Holandés',
    'Mini Rex', 'Neozelandés', 'Polish', 'Rex', 'Angora', 'Arlequín', 'Mariposa (Inglés)', 'Chinchilla',
  ],
  Cobayo: [
    'Mestizo', 'Abisinio', 'Americano (pelo corto)', 'Coronet', 'Crestado', 'Peruano', 'Rex',
    'Sheltie (Silkie)', 'Skinny (sin pelo)', 'Teddy', 'Texel', 'Cuy andino (de carne)',
  ],
  Hámster: [
    'Sirio (Dorado)', 'Ruso (Campbell)', 'Ruso Blanco (Siberiano)', 'Roborovski', 'Chino',
  ],
  Roedor: [
    'Rata doméstica', 'Ratón doméstico', 'Jerbo', 'Chinchilla', 'Degú', 'Ardilla',
  ],
  Hurón: ['Estándar', 'Angora', 'Albino', 'Panda', 'Siamés'],
  Ave: [
    'Agapornis', 'Amazona', 'Cacatúa', 'Canario', 'Diamante Mandarín', 'Guacamayo', 'Loro Gris Africano',
    'Loro Hablador (Amazona)', 'Ninfa (Cocotilla)', 'Periquito Australiano', 'Perico', 'Cotorra Argentina',
    'Jilguero', 'Paloma', 'Gallina', 'Gallo', 'Pato', 'Ganso', 'Pavo', 'Codorniz', 'Faisán', 'Pavo Real',
    'Lorikeet', 'Eclectus', 'Conuro (Aratinga)',
  ],
  Caballo: [
    'Mestizo (Criollo)', 'Andaluz (PRE)', 'Appaloosa', 'Árabe', 'Belga', 'Criollo Argentino',
    'Cuarto de Milla', 'Frisón', 'Hackney', 'Lusitano', 'Mustang', 'Paso Fino', 'Paso Peruano',
    'Percherón', 'Pinto', 'Pony', 'Pura Sangre Inglés', 'Shetland', 'Silla Francés', 'Trakehner',
    'Burro', 'Mula',
  ],
  Bovino: [
    'Mestizo (Criollo)', 'Aberdeen Angus', 'Brahman', 'Brangus', 'Brown Swiss (Pardo Suizo)', 'Charolais',
    'Criollo Saavedreño', 'Gyr', 'Hereford', 'Holstein (Holando)', 'Jersey', 'Limousin', 'Nelore',
    'Normando', 'Shorthorn', 'Simmental', 'Senepol', 'Guzerá', 'Romosinuano', 'Yacumeño',
  ],
  Porcino: [
    'Mestizo (Criollo)', 'Duroc', 'Hampshire', 'Landrace', 'Large White (Yorkshire)', 'Pietrain',
    'Berkshire', 'Mini Pig (Vietnamita)', 'Pelón Mexicano',
  ],
  Ovino: [
    'Mestizo (Criollo)', 'Corriedale', 'Dorper', 'Hampshire Down', 'Merino', 'Romney Marsh', 'Suffolk',
    'Texel', 'Katahdin', 'Pelibuey', 'Santa Inés', 'Black Belly',
  ],
  Caprino: [
    'Mestizo (Criollo)', 'Alpina', 'Anglo Nubia', 'Boer', 'Saanen', 'Toggenburg', 'La Mancha', 'Enana Pigmea',
  ],
  'Camélido': [
    'Llama Q\'ara', 'Llama Th\'ampulli', 'Alpaca Huacaya', 'Alpaca Suri', 'Vicuña', 'Guanaco',
  ],
  Tortuga: [
    'Tortuga de orejas rojas', 'Tortuga de orejas amarillas', 'Tortuga mapa', 'Tortuga rusa',
    'Tortuga mediterránea', 'Tortuga sulcata', 'Tortuga de patas rojas (Morrocoy)', 'Tortuga almizclera',
    'Tortuga de caja',
  ],
  Reptil: [
    'Iguana verde', 'Gecko leopardo', 'Gecko crestado', 'Dragón barbudo (Pogona)', 'Camaleón',
    'Serpiente del maíz', 'Pitón real', 'Boa constrictor', 'Serpiente rey', 'Tegu', 'Varano', 'Anolis',
  ],
  Anfibio: ['Ajolote', 'Rana pacman', 'Rana arborícola', 'Sapo', 'Tritón', 'Salamandra'],
  Pez: [
    'Betta', 'Carpa Koi', 'Disco', 'Escalar (Pez ángel)', 'Goldfish', 'Guppy', 'Molly', 'Neón',
    'Oscar', 'Platy', 'Cíclido africano', 'Corydora', 'Pez payaso', 'Tetra', 'Barbo', 'Trucha',
  ],
  Otro: ['Erizo de tierra', 'Petauro del azúcar', 'Mono', 'Zorro', 'Otro'],
};

const ordenar = (lista: string[]) => [...new Set(lista)].sort((a, b) => a.localeCompare(b, 'es'));

// Especies disponibles (en el orden de arriba).
export const ESPECIES = Object.keys(RAZAS_BASE);

// Razas por especie, sin duplicados y ordenadas.
export const RAZAS: Record<string, string[]> = Object.fromEntries(
  Object.entries(RAZAS_BASE).map(([especie, razas]) => [especie, ordenar(razas)])
);

// Quita tildes y pasa a minúsculas para comparar textos.
export const normalizarTexto = (texto: string) =>
  texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// Busca la especie del catálogo que coincide con un texto libre ("perro", "Canino", "gata"...).
const SINONIMOS: Record<string, string> = {
  perro: 'Perro', perra: 'Perro', canino: 'Perro', can: 'Perro',
  gato: 'Gato', gata: 'Gato', felino: 'Gato',
  conejo: 'Conejo', coneja: 'Conejo',
  cobayo: 'Cobayo', cobaya: 'Cobayo', cuy: 'Cobayo', 'cuyo': 'Cobayo',
  hamster: 'Hámster', raton: 'Roedor', rata: 'Roedor', roedor: 'Roedor', chinchilla: 'Roedor',
  huron: 'Hurón',
  ave: 'Ave', pajaro: 'Ave', loro: 'Ave', gallina: 'Ave', canario: 'Ave', periquito: 'Ave',
  caballo: 'Caballo', yegua: 'Caballo', equino: 'Caballo', burro: 'Caballo',
  vaca: 'Bovino', toro: 'Bovino', bovino: 'Bovino', ternero: 'Bovino',
  cerdo: 'Porcino', chancho: 'Porcino', porcino: 'Porcino',
  oveja: 'Ovino', ovino: 'Ovino', cordero: 'Ovino',
  cabra: 'Caprino', chivo: 'Caprino', caprino: 'Caprino',
  llama: 'Camélido', alpaca: 'Camélido', camelido: 'Camélido', vicuna: 'Camélido',
  tortuga: 'Tortuga', reptil: 'Reptil', iguana: 'Reptil', serpiente: 'Reptil', culebra: 'Reptil',
  anfibio: 'Anfibio', rana: 'Anfibio', pez: 'Pez', pescado: 'Pez', otro: 'Otro',
};

export function especieDelCatalogo(texto: string): string | null {
  const t = normalizarTexto(texto);
  if (!t) return null;
  const exacta = ESPECIES.find((e) => normalizarTexto(e) === t);
  return exacta ?? SINONIMOS[t] ?? null;
}

// Razas a mostrar para una especie; si no se reconoce, todas las razas del catálogo.
export function razasDeEspecie(especie: string): string[] {
  const clave = especieDelCatalogo(especie);
  if (clave) return RAZAS[clave];
  return ordenar(Object.values(RAZAS_BASE).flat());
}
