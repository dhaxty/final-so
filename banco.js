"use strict";

const bloques = {
  PC1: { titulo: "Procesos y CPU", detalle: "Arquitectura, GNU/Linux, FCFS y Round Robin", icono: "cpu" },
  PC2: { titulo: "Memoria y recursos", detalle: "Paginación, mejor ajuste e interbloqueo", icono: "memory" },
  PC3: { titulo: "Archivos y discos", detalle: "E/S, virtualización, permisos, SSTF y SCAN", icono: "disk" },
};

const opcion = (pc, n, tema, pregunta, opciones, explicacion) => ({
  id: pc + "-" + n, pc, n, tema, pregunta, opciones, explicacion,
});
const campo = (etiqueta, valor, tipo = "numero") => ({ etiqueta, valor, tipo });
const caso = (pc, n, tema, pregunta, tabla, campos, explicacion, extras = {}) => ({
  id: pc + "-" + n, pc, n, tema, pregunta, tabla, campos, explicacion, ...extras,
});

function planificacion(n, procesos, quantum) {
  const filas = procesos.map(([id, llegada, rafaga]) => ({ id, llegada, rafaga, restante: rafaga }));
  const pendientes = [...filas].sort((a, b) => a.llegada - b.llegada);
  const cola = [];
  const tramos = [];
  let reloj = 0;
  function admitir() {
    while (pendientes.length && pendientes[0].llegada <= reloj) cola.push(pendientes.shift());
  }
  while (cola.length || pendientes.length) {
    if (!cola.length && pendientes[0].llegada > reloj) {
      tramos.push(["CPU libre", reloj, pendientes[0].llegada]);
      reloj = pendientes[0].llegada;
    }
    admitir();
    const proceso = cola.shift();
    const lapso = Math.min(proceso.restante, quantum || Infinity);
    tramos.push([proceso.id, reloj, reloj + lapso]);
    reloj += lapso;
    proceso.restante -= lapso;
    admitir();
    if (proceso.restante) cola.push(proceso);
    else proceso.fin = reloj;
  }
  const tiempos = filas.map(p => [p.fin, p.fin - p.llegada, p.fin - p.llegada - p.rafaga]);
  const promedios = [1, 2].map(col => tiempos.reduce((total, fila) => total + fila[col], 0) / filas.length);
  const columnas = ["Finalización", "Retorno", "Espera"];
  const camposTabla = filas.map((p, i) => columnas.map((col, j) => campo(col + " de " + p.id, tiempos[i][j])));
  return caso("PC1", n, quantum ? "Round Robin" : "FCFS",
    (quantum ? "Aplica Round Robin con quantum de " + quantum + ". Si hay una llegada al vencer el quantum, encola primero al proceso nuevo." :
      "Aplica FCFS por orden de llegada. Una vez que un proceso comienza, usa la CPU hasta terminar su ráfaga.") +
      " Completa la tabla, escribe el orden de todos los tramos y calcula los dos promedios.",
    { cabecera: ["Proceso", "Llegada", "Ráfaga", ...columnas], filas: procesos, campos: camposTabla },
    [campo("Orden de tramos (ej. P1, P2, P1)", tramos.map(t => t[0]), "secuencia"),
      campo("Retorno promedio", promedios[0]), campo("Espera promedio", promedios[1])],
    "Retorno = finalización − llegada. Espera = retorno − ráfaga. Para el promedio, suma los tiempos de todos los procesos y divide entre " + filas.length + ".",
    { tramos });
}

function disco(n, inicio, peticiones, porScan) {
  const pendientes = [...peticiones];
  const orden = [];
  let posicion = inicio;
  if (porScan) {
    orden.push(...pendientes.filter(p => p >= inicio).sort((a, b) => a - b), 199,
      ...pendientes.filter(p => p < inicio).sort((a, b) => b - a));
  } else {
    while (pendientes.length) {
      pendientes.sort((a, b) => Math.abs(a - posicion) - Math.abs(b - posicion) || a - b);
      posicion = pendientes.shift();
      orden.push(posicion);
    }
  }
  const camino = [inicio, ...orden];
  const saltos = orden.map((p, i) => Math.abs(p - camino[i]));
  const total = saltos.reduce((a, b) => a + b, 0);
  return caso("PC3", n, porScan ? "SCAN" : "SSTF",
    "El disco tiene pistas de 0 a 199. El cabezal parte de " + inicio + ". Peticiones: " + peticiones.join(", ") + ". " +
    (porScan ? "Aplica SCAN hacia las pistas de mayor número. Incluye la pista 199 como punto de giro y termina al atender la última petición." :
      "Aplica SSTF. Si hay empate, elige la pista menor.") + " Escribe el recorrido sin repetir la posición inicial y calcula el desplazamiento total.",
    null, [campo("Recorrido (separa las pistas con comas)", orden, "secuencia"), campo("Desplazamiento total en pistas", total)],
    (porScan ? "En SCAN, el cabezal recorre el disco hasta el extremo indicado antes de invertir el sentido." :
      "En cada paso de SSTF, vuelve a comparar la distancia a todas las peticiones pendientes desde la nueva posición del cabezal.") +
    " Suma de saltos: " + saltos.join(" + ") + " = " + total + ".", { camino });
}

const BANCO = [
  opcion("PC1", 1, "Buses", "Una GPU más potente apenas mejora el rendimiento porque su enlace con la placa satura al transferir datos. ¿Qué explica el cuello de botella?",
    ["Ancho de banda del bus local que conecta la GPU", "Capacidad del registro de instrucciones", "Tamaño del directorio /etc", "Política de reemplazo de páginas"],
    "El bus local, como un enlace PCIe, condiciona la tasa a la que la GPU intercambia datos con el resto del sistema."),
  opcion("PC1", 2, "Buses", "¿Qué bus interconecta la CPU con la memoria principal en el modelo clásico?",
    ["Bus de sistema", "Bus periférico externo", "Bus interno de una impresora", "Bus de alimentación"],
    "El bus de sistema comunica componentes centrales y transporta datos, direcciones y señales de control."),
  opcion("PC1", 3, "Registros", "La CPU necesita leer una posición de RAM. En el modelo clásico, ¿qué registro conserva la dirección de esa posición durante el acceso?",
    ["Registro de dirección de memoria (MAR)", "Registro de datos de memoria (MDR)", "Registro de instrucción (IR)", "Registro de estado"],
    "El MAR contiene la dirección. El MDR contiene el dato leído o el dato que se va a escribir."),
  opcion("PC1", 4, "Ciclo de instrucción", "Tras copiar una instrucción al IR durante fetch, ¿para qué sigue siendo necesaria la memoria?",
    ["Para recuperar instrucciones posteriores y los datos que el programa requiera", "Solo para reiniciar el equipo", "Para almacenar únicamente el resultado de una suma", "Para conservar de forma permanente el contenido del IR"],
    "El IR conserva la instrucción actual. En los siguientes ciclos, el procesador debe obtener más instrucciones y acceder a los datos requeridos."),
  opcion("PC1", 5, "Gestión de archivos", "¿Qué servicio ofrece el sistema de archivos a una aplicación que guarda un documento?",
    ["Una organización lógica mediante archivos y directorios", "Una instrucción de ensamblador para cada carácter", "La elección de la siguiente tarea de CPU", "La gestión de los registros del procesador"],
    "La aplicación trabaja con nombres, rutas y archivos. El sistema de archivos traduce esas operaciones al almacenamiento subyacente."),
  opcion("PC1", 6, "GNU/Linux", "En GNU/Linux, ¿qué argumento posicional de date fija el 25 de abril de 2026 a las 13:40, si tienes los permisos necesarios?",
    ["date 0425134026", "date 2504134026", "date 0425261340", "date 1340042526"],
    "El formato posicional es MMDDhhmm[[CC]YY]. Aquí se concatena 04, 25, 13, 40 y 26."),
  opcion("PC1", 7, "GNU/Linux", "¿Dónde se encuentran habitualmente /etc/passwd y los archivos de configuración específicos del sistema?",
    ["/etc", "/boot", "/media", "/tmp"], "El directorio /etc aloja configuración del sistema, incluidas las bases locales de usuarios y grupos."),
  opcion("PC1", 8, "GNU/Linux", "¿Qué comando muestra un listado largo con tamaños legibles, por ejemplo 12K o 3M?",
    ["ls -lh", "ls -la", "ls -lt", "ls -R"], "La opción -l activa el formato largo. La opción -h muestra tamaños en unidades legibles."),
  opcion("PC1", 9, "Estados de proceso", "En el modelo de cinco estados, el SO está creando un proceso y aún no lo admite a la cola de listos. ¿En qué estado está?",
    ["Nuevo", "Listo", "En ejecución", "Bloqueado"], "Nuevo corresponde a la creación. Listo significa que el proceso ya puede ejecutarse cuando reciba la CPU."),
  opcion("PC1", 10, "GNU/Linux", "¿Con qué comando puedes observar de forma interactiva el consumo de CPU y memoria por proceso?",
    ["top", "pgrep", "kill", "pwd"], "top actualiza los datos periódicamente y combina estadísticas generales con métricas por proceso."),
  opcion("PC1", 11, "GNU/Linux", "¿Cómo consultas en systemd el target predeterminado de arranque?",
    ["systemctl get-default", "systemctl list-units --type=service", "systemctl list-unit-files", "systemctl is-active default.target"],
    "systemctl get-default imprime el target configurado como predeterminado, como graphical.target."),
  opcion("PC1", 12, "Prioridad", "En condiciones comparables y bajo planificación normal de Linux, ¿qué efecto tiene subir el valor nice de 0 a 15?",
    ["Reduce el peso relativo del proceso al competir por CPU", "Aumenta su peso relativo", "Lo suspende inmediatamente", "Lo mueve a una partición más grande"],
    "Un valor nice mayor da menos peso al proceso frente a otros que compiten por CPU bajo la política normal."),
  planificacion(13, [["P1", 4, 3], ["P2", 0, 2], ["P3", 2, 5], ["P4", 3, 4], ["P5", 7, 4], ["P6", 5, 2]]),
  planificacion(14, [["P1", 4, 3], ["P2", 1, 6], ["P3", 3, 4], ["P4", 0, 5], ["P5", 8, 2]], 4),

  opcion("PC2", 1, "Memoria", "Un SO mantiene en memoria principal solo a sí mismo y a un único proceso de usuario. ¿Qué modelo describe este escenario?",
    ["Monoprogramación", "Multiprogramación", "Paginación multinivel", "Segmentación compartida"],
    "En el esquema de monoprogramación solo reside un programa de usuario junto al sistema operativo."),
  opcion("PC2", 2, "Paginación", "¿Cómo se llaman respectivamente los bloques de tamaño fijo de la memoria física y del espacio lógico?",
    ["Marcos y páginas", "Páginas y marcos", "Segmentos e índices", "Sectores y cilindros"],
    "Una página lógica puede alojarse en un marco de igual tamaño en la memoria física."),
  caso("PC2", 3, "Interbloqueo", "Hay un plotter, dos discos, un escáner y dos impresoras. Cada proceso necesita obtener todas sus solicitudes antes de acabar y liberar recursos. ¿Está el sistema en interbloqueo? Escribe un ciclo válido en términos de procesos.",
    { cabecera: ["Proceso", "Tiene", "Pide"], filas: [
      ["Q1", "Plotter, disco", "Escáner, impresora"], ["Q2", "Disco", "Impresora, plotter"],
      ["Q3", "Impresora", "Escáner"], ["Q4", "Escáner", "Disco, impresora"]] },
    [campo("¿Hay interbloqueo? (sí o no)", "sí", "texto"), campo("Ciclo cerrado (repite el proceso inicial)", ["Q1", "Q4", "Q1"], "ciclo")],
    "Q1 necesita el escáner que tiene Q4. Q4 necesita un disco y ambos están ocupados por Q1 y Q2. Q2 espera el plotter de Q1 y Q3 espera el escáner de Q4. La impresora libre no resuelve esas dependencias. Los cuatro procesos quedan bloqueados.",
    { ciclos: [["Q1", "Q4"], ["Q1", "Q4", "Q2"]] }),
  caso("PC2", 4, "Algoritmo del banquero", "Hay tres instancias libres de un único recurso. Calcula el total de instancias, escribe cualquier secuencia segura y determina si el estado seguiría siendo seguro al conceder de entrada una instancia adicional a P3.",
    { cabecera: ["Proceso", "Asignado", "Máximo"], filas: [["P1", 4, 9], ["P2", 2, 4], ["P3", 2, 11], ["P4", 3, 7], ["P5", 1, 5]] },
    [campo("Total de instancias del sistema", 15), campo("Secuencia segura inicial", ["P2", "P1", "P3", "P4", "P5"], "segura"),
      campo("Si P3 recibe una más (seguro o inseguro)", "seguro", "texto")],
    "Las necesidades iniciales son 5, 2, 9, 4 y 4. Una secuencia segura es P2, P1, P3, P4, P5: las instancias libres pasan de 3 a 5, 9, 11, 14 y 15. Tras conceder una a P3 quedan 2 libres. Puede terminar P2, luego P4, P1, P3 y P5."),
  caso("PC2", 5, "Mejor ajuste", "Particiones fijas (en KiB): 350, 450, 648, 250 y 350. Asigna a cada llegada la menor partición libre que le alcance. Cada proceso empieza al entrar en su partición y se libera antes de tomar la foto del instante en que termina. Resuelve el estado en t = 9 ms.",
    { cabecera: ["Proceso", "Llegada (ms)", "Duración (ms)", "Demanda (KiB)"], filas: [["P1", 1, 8, 100], ["P2", 3, 5, 350], ["P3", 2, 3, 500], ["P4", 0, 4, 300], ["P5", 5, 8, 500]] },
    [campo("Memoria en uso efectivo (KiB)", 500), campo("Fragmentación interna (KiB)", 148), campo("Capacidad de particiones ocupadas (KiB)", 648), campo("Proceso en ejecución", "P5", "texto")],
    "P4, P1, P3, P2 y P5 entran respectivamente en 350, 250, 648, 350 y 648 KiB. P3 libera la partición de 648 justo en t = 5. En t = 9 ya finalizaron P4, P3, P2 y P1. Solo queda P5 y se desperdician 648 − 500 = 148 KiB."),
  caso("PC2", 6, "Traducción de direcciones", "Una página tiene 256 KiB. Traduce la dirección lógica 0x1B2F1A a física. Usa formato hexadecimal para el desplazamiento y la dirección física.",
    { cabecera: ["Página", "Marco"], filas: ["1AC", "B21", "36F", "DF6", "61E", "D97", "5CA", "3F1"].map((marco, i) => [i, "0x" + marco]) },
    [campo("Número de página (decimal)", 6), campo("Desplazamiento (hex)", (0x1B2F1A % 0x40000).toString(16), "hex"),
      campo("Dirección física (hex)", (0x5CA * 0x40000 + 0x1B2F1A % 0x40000).toString(16), "hex")],
    "256 KiB = 0x40000 bytes, así que los 18 bits bajos forman el desplazamiento. El cociente da la página 6, el resto es 0x32F1A y el marco es 0x5CA. Dirección física = marco × tamaño de página + desplazamiento."),
  opcion("PC2", 7, "Usuarios", "¿Qué UID identifica al superusuario tradicional root en GNU/Linux?",
    ["0", "1", "1000", "65534"], "El UID 0 identifica al superusuario. El símbolo # es una convención habitual del prompt."),
  opcion("PC2", 8, "GNU/Linux", "¿Cómo consultas el uso de disco total del directorio proyectos con unidades legibles?",
    ["du -sh proyectos", "df -h proyectos", "free -m", "ls -lh proyectos"], "du resume el espacio utilizado por los archivos del directorio. df informa sobre el uso del sistema de archivos que contiene la ruta."),
  opcion("PC2", 9, "Usuarios", "¿Qué opción de useradd impide crear el directorio personal al crear una cuenta?",
    ["-M", "-m", "-G", "-D"], "La M mayúscula impide crear el home. La m minúscula solicita que se cree."),
  opcion("PC2", 10, "Usuarios", "¿Qué comando establece sistemas como grupo principal y cambia el login ana a agomez?",
    ["usermod -g sistemas -l agomez ana", "usermod -G sistemas -l agomez ana", "usermod -g sistemas -d agomez ana", "usermod -g sistemas -l ana agomez"],
    "La opción -g cambia el grupo principal, -l establece el nuevo login y el último argumento es el login actual."),

  opcion("PC3", 1, "Acceso a archivos", "Si debes leer los registros anteriores para llegar al registro deseado, ¿qué tipo de acceso estás usando?",
    ["Secuencial", "Directo", "Aleatorio", "Indexado"], "El acceso secuencial recorre los datos por orden. El acceso directo puede saltar a una posición concreta."),
  opcion("PC3", 2, "Directorios", "¿Qué permite una estructura de directorios acíclica con referencias compartidas?",
    ["Acceder al mismo archivo desde varias rutas sin duplicar su contenido", "Crear ciclos entre directorios", "Hacer una copia física por cada enlace", "Eliminar todos los subdirectorios"],
    "Varias referencias pueden apuntar a la misma entidad en un grafo acíclico. Los ciclos quedan excluidos de la estructura."),
  opcion("PC3", 3, "Entrada y salida", "¿Qué tarea es propia del navegador y queda fuera del subsistema de E/S del SO?",
    ["Decidir la vigencia de una página en la caché HTTP", "Atender interrupciones del dispositivo", "Enviar comandos al dispositivo mediante su controlador", "Exponer una interfaz uniforme para operaciones de E/S"],
    "Las reglas de caché HTTP son responsabilidad de la aplicación. El subsistema de E/S ofrece operaciones y gestiona la comunicación con dispositivos."),
  opcion("PC3", 4, "Entrada y salida", "Un hilo inicia una lectura de E/S asíncrona. ¿Qué sucede mientras se completa la operación?",
    ["Puede seguir trabajando y enterarse del resultado mediante una notificación", "Debe permanecer bloqueado hasta recibir el último byte", "Debe apagar todas las interrupciones", "El controlador detiene todos los demás dispositivos"],
    "Una interfaz asíncrona separa la solicitud de su finalización. El hilo puede continuar y recibir el resultado más tarde."),
  opcion("PC3", 5, "RAID", "En un RAID 1 de dos discos, ¿de dónde se recuperan los datos si falla un disco?",
    ["De la copia espejo del disco restante", "De la paridad distribuida entre los discos restantes", "De la mitad de bloques repartidos en el disco restante", "Del registro de instrucciones"],
    "RAID 1 replica los datos en espejo. Cada disco contiene una copia completa de los datos del volumen."),
  opcion("PC3", 6, "Multicomputadoras", "¿Qué característica tiene un clúster de multicomputadoras?",
    ["Cada nodo tiene memoria propia y se comunica por una red", "Todos los nodos leen la misma RAM física como requisito", "La red de interconexión no influye en el rendimiento", "Un solo nodo tiene CPU y todos los demás son discos"],
    "Los nodos cuentan con memoria local. La calidad de la red y su interfaz influyen en latencia y rendimiento."),
  opcion("PC3", 7, "Virtualización", "¿Qué tipo de hipervisor se ejecuta directamente sobre el hardware y administra los sistemas invitados?",
    ["Tipo 1", "Tipo 2", "Hipervisor alojado", "Gestor de arranque"], "Un hipervisor de tipo 1 opera directamente sobre el hardware. El de tipo 2 se ejecuta sobre un sistema operativo anfitrión."),
  opcion("PC3", 8, "GNU/Linux", "¿Con qué comando empaquetas el directorio entrega y lo comprimes con gzip en entrega.tar.gz?",
    ["tar -czf entrega.tar.gz entrega", "tar -xzf entrega.tar.gz entrega", "tar -cf entrega.tar.gz entrega", "gunzip entrega.tar.gz"],
    "En tar, -c crea el archivo, -z usa gzip y -f introduce el nombre del archivo de salida."),
  disco(9, 100, [46, 142, 86, 172, 88, 103, 145, 95, 170, 125], false),
  disco(10, 100, [46, 142, 86, 172, 88, 102, 145, 97, 170, 125], true),
  caso("PC3", 11, "Permisos Linux", "Escribe un comando chmod en modo simbólico para convertir los permisos de file de -rwxr--r-- a -rw-r-x---.",
    null, [campo("Comando", "chmod u-x,g+x,o-r file", "chmod")],
    "El dueño pierde ejecución, el grupo gana ejecución y otros pierden lectura. También puedes fijar los permisos de forma explícita con chmod u=rw,g=rx,o= file."),
  caso("PC3", 12, "Propiedad y permisos Linux", "Como administrador, cambia el dueño y grupo de /opt/apache y de todo su contenido a apache:apache. El usuario y el grupo aún no existen. Elimina los permisos de otros en todo el árbol conservando los del dueño y del grupo.",
    null, [campo("Crear el grupo apache", "groupadd apache", "comando"),
      campo("Crear la cuenta apache con grupo principal apache", "useradd -g apache apache", "comando"),
      campo("Cambiar dueño y grupo recursivamente", "chown -R apache:apache /opt/apache", "comando"),
      campo("Quitar permisos de otros recursivamente", "chmod -R o-rwx /opt/apache", "comando")],
    "Primero crea el grupo y después la cuenta con -g. Usa -R para incluir directorios y archivos. Con o-rwx (o con o=) el cambio afecta solo a otros.",
    { ayuda: "Usa groupadd, useradd, chown y chmod. Escribe un comando por campo con la ruta absoluta cuando corresponda." }),
];
