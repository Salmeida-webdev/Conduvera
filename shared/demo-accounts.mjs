export const DEMO_PASSWORD='ConduveraDemo2026!';
export const DEMO_ROLES=[
  ['proprietario','Proprietário'],['administrador','Administrador'],
  ['gestor','Gestor'],['sdr','SDR'],['vendedor','Vendedor']
];
export const DEMO_TENANTS=[
  {key:'aurora',name:'Aurora Odonto',segment:'Saúde',names:['Marina Costa','Rafael Lima','Camila Duarte','Pedro Azevedo','Luiza Ribeiro']},
  {key:'vertice',name:'Vértice Engenharia',segment:'Engenharia',names:['Bruno Rocha','Ana Martins','Diego Alves','Beatriz Melo','Felipe Nunes']},
  {key:'nativa',name:'Nativa Educação',segment:'Educação',names:['Paula Mendes','Lucas Prado','Carla Freitas','João Reis','Helena Alves']}
];
export const demoEmail=(tenant,role)=>role+'.'+tenant+'@demo.conduvera.example';
