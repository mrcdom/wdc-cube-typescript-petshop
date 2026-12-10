/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Vocabulário da geração: nomes de pessoas e de pets, ruas, bairros e marcas (todas fictícias).
 */

export const FIRST_NAMES_F = [
  'Ana', 'Beatriz', 'Camila', 'Daniela', 'Eduarda', 'Fernanda', 'Gabriela', 'Helena', 'Isabela', 'Juliana', 'Larissa',
  'Mariana', 'Natália', 'Olívia', 'Patrícia', 'Rafaela', 'Sofia', 'Tatiane', 'Valentina', 'Vitória', 'Alice', 'Bianca',
  'Carolina', 'Débora', 'Elaine', 'Flávia', 'Giovana', 'Heloísa', 'Ingrid', 'Jéssica', 'Lívia', 'Manuela', 'Nicole',
  'Priscila', 'Renata', 'Sabrina', 'Simone', 'Lúcia', 'Marta', 'Cecília',
];

export const FIRST_NAMES_M = [
  'André', 'Bruno', 'Carlos', 'Diego', 'Eduardo', 'Felipe', 'Gabriel', 'Henrique', 'Igor', 'João', 'Lucas', 'Marcelo',
  'Nicolas', 'Otávio', 'Paulo', 'Rafael', 'Samuel', 'Thiago', 'Vinícius', 'Arthur', 'Bernardo', 'Caio', 'Daniel',
  'Enzo', 'Fábio', 'Guilherme', 'Hugo', 'Leonardo', 'Mateus', 'Pedro', 'Ricardo', 'Rodrigo', 'Sérgio', 'Túlio',
  'Victor', 'Wagner', 'Márcio', 'Renato', 'Davi', 'Murilo',
];

export const LAST_NAMES = [
  'Silva', 'Santos', 'Oliveira', 'Souza', 'Rodrigues', 'Ferreira', 'Alves', 'Pereira', 'Lima', 'Gomes', 'Costa',
  'Ribeiro', 'Martins', 'Carvalho', 'Almeida', 'Lopes', 'Soares', 'Fernandes', 'Vieira', 'Barbosa', 'Rocha', 'Dias',
  'Nascimento', 'Andrade', 'Moreira', 'Nunes', 'Marques', 'Machado', 'Mendes', 'Freitas', 'Cardoso', 'Ramos',
  'Gonçalves', 'Santana', 'Teixeira', 'Araújo', 'Pinto', 'Campos', 'Moura', 'Correia', 'Cavalcanti', 'Monteiro',
  'Batista', 'Duarte', 'Prado', 'Menezes', 'Nogueira', 'Bezerra', 'Farias', 'Tavares',
];

export const PET_NAMES_M = [
  'Thor', 'Bob', 'Max', 'Toby', 'Billy', 'Fred', 'Zeus', 'Simba', 'Apolo', 'Bento', 'Pingo', 'Rex', 'Theo', 'Luke',
  'Ozzy', 'Paçoca', 'Biscoito', 'Chico', 'Frajola', 'Tom', 'Marley', 'Scooby', 'Bolinha', 'Duque', 'Floquinho', 'Nescau',
  'Pipoca', 'Rocky', 'Tobias', 'Ziggy', 'Banguela', 'Faísca', 'Gaspar', 'Juca', 'Leão', 'Milo', 'Oliver', 'Pudim',
  'Romeu', 'Tufão', 'Félix', 'Garfield', 'Chiquinho', 'Bidu', 'Caju', 'Dengo', 'Fumaça', 'Jack', 'Kiko', 'Nino',
];

export const PET_NAMES_F = [
  'Mel', 'Luna', 'Nina', 'Lola', 'Amora', 'Belinha', 'Maya', 'Pandora', 'Kiara', 'Pretinha', 'Princesa', 'Cacau',
  'Lua', 'Jade', 'Mia', 'Frida', 'Pérola', 'Fiona', 'Bela', 'Estrela', 'Babi', 'Cookie', 'Dora', 'Flor', 'Gigi',
  'Jujuba', 'Laila', 'Mimi', 'Nala', 'Olívia', 'Pipoca', 'Quica', 'Safira', 'Tieta', 'Vida', 'Zoe', 'Brisa', 'Canela',
  'Duna', 'Eva', 'Fofa', 'Hana', 'Isis', 'Juma', 'Kika', 'Lili', 'Malu', 'Nara', 'Polly', 'Sushi',
];

export const STREETS = [
  'Rua das Acácias', 'Rua dos Ipês', 'Avenida das Palmeiras', 'Rua Sete de Setembro', 'Rua XV de Novembro',
  'Rua Tiradentes', 'Avenida Brasil', 'Rua da Paz', 'Rua das Flores', 'Rua do Comércio', 'Alameda dos Anjos',
  'Rua Santos Dumont', 'Rua Rui Barbosa', 'Avenida Getúlio Vargas', 'Rua Marechal Deodoro', 'Rua José Bonifácio',
  'Rua Monteiro Lobato', 'Rua Cecília Meireles', 'Rua Machado de Assis', 'Rua Carlos Gomes', 'Rua dos Girassóis',
  'Rua das Hortênsias', 'Avenida dos Bandeirantes', 'Rua São José', 'Rua Santa Rita', 'Rua do Sol', 'Rua da Aurora',
  'Travessa dos Pássaros', 'Rua das Laranjeiras', 'Rua dos Jacarandás', 'Rua Anita Garibaldi', 'Rua Dom Pedro II',
  'Avenida Independência', 'Rua Barão do Rio Branco', 'Rua Visconde de Mauá', 'Rua Padre Anchieta', 'Rua Bela Vista',
  'Rua Boa Esperança', 'Rua Primavera', 'Rua Esmeralda',
];

/** Bairros por unidade (fictícios ou genéricos). */
export const DISTRICTS: Record<number, string[]> = {
  1: ['Vila Mariana', 'Pinheiros', 'Moema', 'Perdizes', 'Tatuapé', 'Santana', 'Butantã', 'Ipiranga', 'Lapa', 'Saúde'],
  2: ['Cambuí', 'Taquaral', 'Barão Geraldo', 'Castelo', 'Guanabara', 'Bonfim', 'Botafogo', 'Nova Campinas'],
  3: ['Batel', 'Água Verde', 'Bigorrilho', 'Portão', 'Juvevê', 'Cabral', 'Mercês', 'Santa Felicidade', 'Boa Vista'],
  4: ['Savassi', 'Funcionários', 'Lourdes', 'Pampulha', 'Buritis', 'Sion', 'Santo Antônio', 'Floresta', 'Gutierrez'],
};

/** Faixa de CEP e DDD por unidade. */
export const CEP_RANGES: Record<number, { from: number; to: number; ddd: string; city: string; state: string }> = {
  1: { from: 1000, to: 5999, ddd: '11', city: 'São Paulo', state: 'SP' },
  2: { from: 13000, to: 13139, ddd: '19', city: 'Campinas', state: 'SP' },
  3: { from: 80000, to: 82999, ddd: '41', city: 'Curitiba', state: 'PR' },
  4: { from: 30000, to: 31999, ddd: '31', city: 'Belo Horizonte', state: 'MG' },
};

/** Marcas fictícias. */
export const BRANDS = [
  'Patanobre', 'Focinho Feliz', 'Bicho Bom', 'NutriPet', 'Vitalis', 'Pelagem+', 'Rabo Alegre', 'Bigode', 'Matilha',
  'Ninho Verde', 'PetLar', 'Aqualume', 'Gaiola Real', 'Faro Fino', 'Purrfeito', 'Latido', 'Miado', 'Pegada',
  'Bem Cuidar', 'Campo Aberto', 'Terra Viva', 'Selvagem', 'Doce Lar', 'Escama', 'Pena Leve',
];

/** Prefixos e sufixos de nomes de fornecedores. */
export const SUPPLIER_PREFIXES = [
  'Distribuidora', 'Comercial', 'Atacado', 'Indústria', 'Importadora', 'Laboratório', 'Agropecuária', 'Casa',
];
export const SUPPLIER_CORES = [
  'Pantanal', 'Serra Azul', 'Horizonte', 'Boa Safra', 'Vale Verde', 'Rio Claro', 'Três Marias', 'Aurora', 'Ipê',
  'Cerrado', 'Mantiqueira', 'Araucária', 'Litoral', 'Planalto', 'Jequitibá', 'Bem-te-vi', 'Sabiá', 'Paraná',
  'Tietê', 'Guaporé',
];
