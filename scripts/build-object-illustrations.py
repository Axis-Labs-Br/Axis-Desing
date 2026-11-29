import json,pathlib
A='#3374F5';B='#B9D1FF';I='#223754';P='#EEF4FF';W='#FFFFFF';O='#F1B45C'
def r(x,y,w,h,fill=A,rx=6):return {'tag':'rect','attrs':{'x':x,'y':y,'width':w,'height':h,'rx':rx,'fill':fill}}
def c(x,y,rad,fill=A):return {'tag':'circle','attrs':{'cx':x,'cy':y,'r':rad,'fill':fill}}
def path(d,fill=A):return {'tag':'path','attrs':{'d':d,'fill':fill}}
def line(x,y,xx,yy):return {'tag':'line','attrs':{'x1':x,'y1':y,'x2':xx,'y2':yy,'stroke':I,'strokeWidth':3}}
objects={
'carro':('Transporte',[r(12,52,96,35),path('M25 52 38 30H78L95 52',B),r(42,34,28,18,W,2),c(34,88,12,I),c(88,88,12,I),c(34,88,5,W),c(88,88,5,W)]),
'semaforo':('Transporte',[r(53,84,14,26,I),r(37,8,46,80,I,12),c(60,25,9,'#ED786E'),c(60,49,9,O),c(60,73,9,'#6BBDA3')]),
'presente':('Celebrações',[r(20,48,80,60,A),r(15,40,90,19,B),r(53,40,14,68,O,1),path('M59 39C7 42 20 1 43 17L59 39M61 39C112 41 100 0 78 17L61 39',O)]),
'balao':('Celebrações',[{'tag':'ellipse','attrs':{'cx':60,'cy':38,'rx':30,'ry':34,'fill':A}},path('M60 70 53 80H67Z',A),line(60,80,56,112),c(49,25,7,B)]),
'grafico':('Negócios',[line(16,12,16,105),line(16,105,110,105),r(29,63,17,36,B,2),r(53,42,17,57,A,2),r(77,19,17,80,I,2)]),
'notebook':('Tecnologia',[r(17,15,86,65,I),r(23,21,74,52,B,2),path('M17 80 3 101Q3 108 13 108H107Q117 108 117 101L103 80Z',A),r(43,86,34,8,W,2)]),
'camera':('Objetos',[r(9,33,102,69,I,12),r(25,21,34,18,A,3),c(66,66,26,B),c(66,66,16,A),c(66,66,8,I),c(96,47,5,O)]),
'mala':('Viagens',[r(39,11,42,18,I,6),r(17,24,86,79,A,12),r(33,33,9,61,B,3),r(78,33,9,61,B,3),c(33,106,6,I),c(87,106,6,I)]),
'planta':('Plantas',[path('M60 75C7 65 10 12 18 12C53 12 70 43 60 75',B),path('M60 72C113 61 111 10 103 10C73 15 52 43 60 72',A),r(56,47,8,42,I,1),path('M31 78H89L81 113H39Z',O)]),
'flor':('Plantas',[r(56,54,7,59,I,2),path('M60 87C20 85 24 65 30 65C48 65 60 78 60 87',B),c(43,27,17,B),c(77,27,17,B),c(42,51,17,B),c(78,51,17,B),c(60,38,18,A),c(60,38,8,O)]),
'arvore':('Plantas',[r(52,65,16,48,I,2),c(37,52,27,B),c(82,52,27,A),c(59,29,27,A)]),
'livro':('Educação',[r(21,10,79,100,A,8),r(21,10,12,100,I,3),r(43,27,44,5,W,1),r(43,39,33,4,B,1),r(43,79,32,5,W,1)]),
'fone':('Objetos',[path('M17 66V51C17 1 103 1 103 51V66H93V51C93 16 27 16 27 51V66Z',I),r(11,57,25,43,A,10),r(84,57,25,43,A,10)]),
'relogio':('Objetos',[c(60,60,50,I),c(60,60,43,P),line(60,60,60,30),line(60,60,82,75),c(60,60,5,A)]),
'casa':('Arquitetura',[path('M8 55 60 10 112 55',A),r(22,50,76,63,B,2),r(50,75,23,38,I,2),r(30,62,15,17,W,1),r(78,62,13,17,W,1)]),
'guarda-chuva':('Objetos',[path('M8 61C8-4 112-4 112 61Q96 48 81 61Q62 49 44 61Q27 49 8 61',A),path('M56 49H63V97C63 117 35 117 35 97H42C42 107 56 107 56 97Z',I)]),
'medalha':('Negócios',[path('M32 5H53L73 50 49 60Z',A),path('M68 5H90L70 60 47 50Z',B),c(60,78,30,O),path('M60 57 66 70 80 72 70 82 72 96 60 89 48 96 50 82 40 72 54 70Z',W)]),
'cafe':('Comida',[path('M18 36H87V76Q87 102 52 102Q18 102 18 76Z',A),path('M86 43H100Q119 43 112 65Q106 82 86 78V69Q100 73 103 62Q109 50 86 52Z',I),r(12,105,89,5,I,2),r(31,8,5,19,B,2),r(49,4,5,23,B,2),r(67,8,5,19,B,2)]),
'nuvem':('Natureza',[path('M23 88C-3 83 0 43 25 44C34 4 87 8 91 47C124 43 133 88 99 90Z',B),c(60,51,25,A)]),
'peixe':('Animais',[path('M16 60Q60 4 105 60Q60 116 16 60L3 87V33Z',A),c(82,54,5,I),path('M47 36 61 14 76 36Z',B)]),
'gato':('Animais',[path('M22 50 20 10 47 30Q60 24 73 30L100 10 98 52Q120 104 61 111Q0 104 22 50',B),c(41,62,5,I),c(80,62,5,I),path('M52 78H69L60 87Z',A),line(29,80,5,75),line(90,80,115,75)]),
'cachorro':('Animais',[r(28,25,64,79,B,23),path('M30 30C-3 11-2 87 23 83L35 47Z',I),path('M90 30C123 11 122 87 97 83L85 47Z',I),c(45,61,5,I),c(76,61,5,I),r(49,77,22,13,I,6)]),
'borboleta':('Animais',[path('M56 57C-12-12 0 111 54 77Z',A),path('M64 57C132-12 120 111 66 77Z',B),r(56,35,8,67,I,4),line(60,42,45,20),line(60,42,77,20)]),
'pasta':('Negócios',[path('M10 29Q10 20 20 20H48L61 32H101Q110 32 110 42V100H10Z',I),path('M6 45H116L102 107H18Z',A)]),
'calculadora':('Negócios',[r(25,5,70,110,I,10),r(33,14,54,27,B,3),*[r(34+x*20,52+y*18,14,12,O if x==2 else W,2) for x in range(3) for y in range(3)]]),
'celular':('Tecnologia',[r(31,4,58,112,I,10),r(37,15,46,85,B,3),c(60,107,4,W),r(43,30,32,22,A,4)]),
'lampada':('Objetos',[path('M36 82C36 65 17 65 17 40C17-9 103-9 103 40C103 65 84 65 84 82Z',O),r(39,83,42,10,I,2),r(42,97,36,10,I,2),r(48,109,24,7,I,2)]),
'carrinho':('Comércio',[path('M10 19H25L39 85H99L113 38H31',B),line(26,26,40,87),c(49,103,9,I),c(92,103,9,I)]),
'escudo':('Negócios',[path('M60 6 107 23V60Q103 95 60 115Q17 95 13 60V23Z',A),path('M34 58 52 77 86 39 93 46 52 91 27 65Z',W)]),
'cacto':('Plantas',[r(49,12,24,79,A,12),path('M52 62H34Q16 62 16 44V31H28V44Q28 50 34 50H52Z',B),path('M70 75H91Q107 75 107 57V47H95V57Q95 63 90 63H70Z',A),path('M33 87H89L82 115H41Z',O)])}
result=[]
for name,(category,paths) in objects.items():result.append({'id':'axis-object-'+name,'name':name.replace('-',' ').title()+' · ilustração','category':category,'tags':[name,category.lower(),'ilustração','objeto','sem fundo','gráfico','apresentação'],'paths':paths,'viewBox':[120,120],'style':'solid','source':'graphic','credit':'Ilustração original AxisDesign'})
pathlib.Path('public/elements/objects.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),encoding='utf8')
print('original objects',len(result))
