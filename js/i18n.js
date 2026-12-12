const STORAGE_KEY = 'stepmaniaw.language.v1';
const LANGUAGE_CHANGE_EVENT = 'stepmania-language-change';

const TRANSLATION_PAIRS = [
  ['Idioma', 'Language'],
  ['Volver a la selección de canciones', 'Back to song selection'],
  ['Vista previa de la canción', 'Song preview'],
  ['Reproducir vista previa', 'Play preview'],
  ['Pausar vista previa', 'Pause preview'],
  ['Posición de la vista previa', 'Preview position'],
  ['Silenciar vista previa', 'Mute preview'],
  ['Activar sonido', 'Unmute preview'],
  ['Volumen de la vista previa', 'Preview volume'],
  ['Hora local', 'Local time'],
  ['Configurar teclas y desplazamiento', 'Configure keys and scroll speed'],
  ['Teclas', 'Keys'],
  ['Entrar en pantalla completa', 'Enter fullscreen'],
  ['Salir de pantalla completa', 'Exit fullscreen'],
  ['Mando conectado', 'Gamepad Connected'],
  ['Elige una canción', 'Pick a song'],
  ['Más jugadas', 'Played a lot'],
  ['Las canciones que juegues aparecerán aquí.', 'Songs you play will show up here.'],
  ['Marca una dificultad como favorita en la biblioteca para guardarla.', 'Heart a chart in the library to save it.'],
  ['Abrir en Zenius-I-Vanisher', 'Open on Zenius-I-Vanisher'],
  ['Canción desconocida', 'Unknown song'],
  ['🏠 Inicio', '🏠 Home'],
  ['Mostrar más', 'Show more'],
  ['Mostrar menos', 'Show less'],
  ['Buscar canciones', 'Browse songs'],
  ['Recientes', 'Recent'],
  ['Guardadas', 'Saved'],
  ['Listas principales', 'Top charts'],
  ['Abrir un paquete', 'Open a pack'],
  ['Crear un simfile', 'Make a simfile'],
  ['Tu navegador no admite la etiqueta de vídeo.', 'Your browser does not support the video tag.'],
  ['🎬 Convirtiendo vídeo...', '🎬 Converting video...'],
  ['Alternar pantalla completa (F)', 'Toggle Fullscreen (F)'],
  ['Salir de pantalla completa (ESC o F)', 'Exit Fullscreen (ESC or F)'],
  ['Velocidad', 'Speed'],
  ['Más lento ([)', 'Slower ([)'],
  ['Más rápido (])', 'Faster (])'],
  ['Más lento', 'Slower'],
  ['Más rápido', 'Faster'],
  ['Haz clic o usa WASD o las flechas del teclado', 'Click or use WASD or the arrow keys'],
  ['Haz clic o usa WASD o las flechas', 'Click or use WASD/Arrow keys'],
  ['✕ Cerrar', '✕ Close'],
  ['📊 Puntaje', '📊 Score'],
  ['Información de la canción seleccionada', 'Selected song information'],
  ['Su información y dificultades aparecerán aquí. El reproductor estará junto al reloj.', 'Song details and difficulties will appear here. The player will be next to the clock.'],
  ['Datos de la canción', 'Song details'],
  ['Duración', 'Duration'],
  ['Vida', 'Life'],
  ['Combo', 'Combo'],
  ['Dificultades', 'Difficulties'],
  ['Dificultad', 'Difficulty'],
  ['No hay dificultades disponibles', 'No difficulties available'],
  ['No hay dificultades disponibles.', 'No difficulties available.'],
  ['Nivel', 'Level'],
  ['Jugar', 'Play'],
  ['Puntuación', 'Score'],
  ['Opciones de juego', 'Game options'],
  ['Cerrar opciones', 'Close options'],
  ['Flechas', 'Arrows'],
  ['Clásicas', 'Classic'],
  ['Tomates', 'Tomatoes'],
  ['Conejito', 'Bunny'],
  ['Velocidad de desplazamiento', 'Scroll speed'],
  ['Juego', 'Gameplay'],
  ['Autoplay', 'Autoplay'],
  ['El juego pulsa las notas automáticamente.', 'The game automatically hits notes for you.'],
  ['Alternar entre los modos X y C', 'Switch between X and C modes'],
  ['Activar modo C', 'Enable C mode'],
  ['Activar modo X', 'Enable X mode'],
  ['Multiplicador X', 'X multiplier'],
  ['Velocidad constante', 'Constant speed'],
  ['Fondos', 'Backgrounds'],
  ['Cargar imágenes de fondo', 'Load background images'],
  ['Desactivado, el fondo del escenario será negro.', 'When disabled, the stage background will be black.'],
  ['Opacidad del fondo', 'Background opacity'],
  ['Oculto', 'Hidden'],
  ['Visible', 'Visible'],
  ['Pista de notas', 'Note highway'],
  ['Opacidad', 'Opacity'],
  ['Transparente', 'Transparent'],
  ['Negro', 'Black'],
  ['Visualizaciones musicales', 'Music visualizations'],
  ['Añade una animación que reacciona a la música sobre el fondo actual.', 'Add an animation that reacts to the music over the current background.'],
  ['Desactivadas', 'Off'],
  ['Deja visible solo la imagen de fondo.', 'Show only the background image.'],
  ['Barras ecualizadoras', 'Equalizer bars'],
  ['Barras que responden a las frecuencias de la canción.', 'Bars that respond to the song frequencies.'],
  ['Ondas', 'Waves'],
  ['Ondas luminosas que siguen la forma del audio.', 'Glowing waves that follow the audio waveform.'],
  ['Opacidad de la visualización', 'Visualization opacity'],
  ['Opaca', 'Opaque'],
  ['Modo de fusión', 'Blend mode'],
  ['Trama', 'Screen'],
  ['Multiplicar', 'Multiply'],
  ['Superponer', 'Overlay'],
  ['Aclarar', 'Lighten'],
  ['Diferencia', 'Difference'],
  ['Los cambios se guardan automáticamente.', 'Changes are saved automatically.'],
  ['Configuración de teclas', 'Key settings'],
  ['Personaliza las teclas para cada dirección.', 'Customize the keys for each direction.'],
  ['Cerrar configuración', 'Close settings'],
  ['Desplazamiento de las flechas', 'Arrow direction'],
  ['Dirección del desplazamiento', 'Scroll direction'],
  ['Subir', 'Up'],
  ['Bajar', 'Down'],
  ['Asignación de teclas', 'Key bindings'],
  ['Espacio, [ ], la barra inversa y el acento grave están reservados para acciones. Pulsa una tecla asignada para quitarla.', 'Space, [ ], backslash, and backtick are reserved for actions. Press a bound key to remove it.'],
  ['Restablecer', 'Reset'],
  ['Listo', 'Done'],
  ['Izquierda', 'Left'],
  ['Abajo', 'Down'],
  ['Arriba', 'Up'],
  ['Derecha', 'Right'],
  ['Retroceso', 'Backspace'],
  ['Tabulador', 'Tab'],
  ['Intro', 'Enter'],
  ['Mayús', 'Shift'],
  ['Espacio', 'Space'],
  ['Escuchando…', 'Listening…'],
  ['Añadir tecla', 'Add key'],
  ['Sin teclas asignadas', 'No keys assigned'],
  ['Se restauraron WASD y las flechas del teclado.', 'WASD and the arrow keys have been restored.'],
  ['Las flechas bajan por la pantalla.', 'Arrows scroll down the screen.'],
  ['Las flechas suben por la pantalla.', 'Arrows scroll up the screen.'],
  ['No se pudo asignar esa tecla.', 'That key could not be assigned.'],
  ['Resultado', 'Results'],
  ['Salud agotada', 'Health Depleted'],
  ['Resumen de juicios', 'Judgment breakdown'],
  ['Combo obtenido', 'Max combo'],
  ['Porcentaje', 'Percentage'],
  ['Puntaje', 'Score'],
  ['Canción', 'Song'],
  ['Fondo de la canción', 'Song background'],
  ['Jugar de nuevo', 'Play again'],
  ['Seleccionar música', 'Select a song'],
  ['Canción desconocida', 'Unknown Song'],
  ['Desconocido', 'Unknown'],
  ['Notas', 'Notes'],
  ['Maravilloso', 'Marvelous'],
  ['Perfecto', 'Perfect'],
  ['Genial', 'Great'],
  ['Bien', 'Good'],
  ['Boo', 'Boo'],
  ['Fallo', 'Miss'],
  ['🏆 ¡Primera marca!', '🏆 First clear!'],
  ['🏆 ¡Nuevo récord personal!', '🏆 New PB!'],
  ['Elige otra canción', 'Pick a different song'],
  ['Reintentar', 'Retry'],
  ['Iniciar', 'Start'],
  ['Gráfico', 'Chart'],
  ['Preparando el audio…', 'Getting the audio…'],
  ['Preparando el gráfico', 'Getting the chart'],
  ['Preparando el audio', 'Getting the audio'],
  ['Probando otra descarga', 'Trying another download'],
  ['Buscando…', 'Searching…'],
  ['Borrador guardado', 'Saved draft'],
  ['Descarga fallida', 'Download failed'],
  ['No se pudo abrir ese paquete', "Couldn't open that pack"],
  ['No se puede jugar este gráfico aquí', "This chart can't be played here"],
  ['Este simfile no tiene gráficos jugables. Prueba con otra canción.', 'This simfile has no playable charts. Try a different song.'],
  ['Este paquete no tiene gráficos Dance-Single para jugar.', 'This pack has no dance-single charts to play.'],
  ['Este paquete no tiene música. Añade un archivo ogg o mp3 en el editor.', 'This pack has no music file. Add an ogg/mp3 in the editor.'],
  ['No se pudo leer este gráfico.', 'Could not read this chart.'],
  ['No se encontró ese borrador del editor en este dispositivo.', 'That editor draft was not found on this device.'],
  ['Algo salió mal. Inténtalo de nuevo o elige otra canción.', 'Something went wrong. Try again or pick another song.'],
  ['El proxy de descarga bloqueó este archivo de audio. Pulsa Reintentar o elige otra canción.', 'The download proxy blocked this audio file. Try Retry or pick another song.'],
  ['No se pudo descargar esta canción (la URL del archivo no es válida). Pulsa Reintentar o prueba otra canción.', 'Could not download this song (bad file URL). Try Retry or another song.'],
  ['No se pudo descargar esta canción mediante ningún proxy. Pulsa Reintentar o prueba otra canción.', 'Could not download this song through any proxy. Try Retry or another song.'],
  ['No se pudo descargar el audio de esta canción. Pulsa Reintentar o elige otra.', 'Could not download the audio for this song. Try Retry or pick another.'],
  ['La caché de audio del navegador no está disponible.', 'Browser audio cache is unavailable.'],
  ['El vídeo de fondo todavía se está convirtiendo', 'Background video still converting'],
  ['¡Elige tu música!', 'Choose your music!'],
  ['Cerrar', 'Close'],
  ['Música descargada', 'Downloaded music'],
  ['Límite de caché', 'Cache limit'],
  ['Cambiar límite de caché', 'Change cache limit'],
  ['Ilimitado', 'Unlimited'],
  ['Aplicar', 'Apply'],
  ['Borrar todo', 'Clear all'],
  ['Buscar', 'Search'],
  ['Colecciones', 'Collections'],
  ['Favoritos', 'Favorites'],
  ['Título de canción o artista', 'Song title or artist'],
  ['Título de canción o artista...', 'Song title or artist...'],
  ['Filtrar esta lista', 'Filter this list'],
  ['Inicio', 'Home'],
  ['Cargando contenido...', 'Loading content...'],
  ['Cargando listas…', 'Loading lists…'],
  ['Cargando las listas más recientes y principales…', 'Loading latest & top lists…'],
  ['No se encontraron canciones en esta lista.', 'No songs were found in this list.'],
  ['No se pudieron cargar algunas listas de Zenius. Inténtalo de nuevo más tarde.', 'Some Zenius lists could not load. Try again later.'],
  ['Tiene vídeo', 'Has Video'],
  ['Vídeo', 'Video'],
  ['Categoría', 'Category'],
  ['Colección', 'Collection'],
  ['Cargando...', 'Loading...'],
  ['Cargando…', 'Loading…'],
  ['No se encontró contenido', 'No content found'],
  ['Esta carpeta está vacía o no se pudo interpretar su contenido.', "This directory appears to be empty or the content couldn't be parsed."],
  ['No se encontraron resultados', 'No results found'],
  ['Prueba a cambiar los términos de búsqueda.', 'Try adjusting your search terms.'],
  ['Error:', 'Error:'],
  ['Sin resultados', 'No results'],
  ['Favoritos', 'Favorites'],
  ['Todavía no tienes canciones favoritas', 'No favorite songs yet'],
  ['Marca una canción como favorita para guardarla. Solo estará disponible en este dispositivo.', 'Star a song to add it to your favorites. They stay on this device only.'],
  ['Quitar', 'Remove'],
  ['Añadir', 'Add'],
  ['Quitar de las colecciones favoritas', 'Remove from favorite collections'],
  ['Añadir a las colecciones favoritas', 'Add to favorite collections'],
  ['Canciones descargadas', 'Downloaded songs'],
  ['¿Quieres borrar todas las canciones descargadas de este navegador?', 'Remove all downloaded songs from this browser?'],
  ['No hay canciones descargadas guardadas.', 'No downloaded songs are being kept.'],
  ['Selector de canciones', 'Song selector'],
  ['Canciones', 'Songs'],
  ['Error', 'Error'],
  ['No se pudo iniciar la canción. Inténtalo de nuevo.', 'Could not start the song. Please try again.'],
  ['Preparando la partida…', 'Preparing the game…'],
  ['Descargando información de la canción…', 'Loading song details…'],
  ['Descargando audio…', 'Downloading audio…'],
  ['Descargando otro formato de audio…', 'Downloading another audio format…'],
  ['Descargando paquete de canción…', 'Downloading song pack…'],
  ['Guardando canción en la caché…', 'Saving song to the cache…'],
  ['Preparando audio…', 'Preparing audio…'],
  ['Cargando audio guardado…', 'Loading saved audio…'],
  ['Progreso de descarga', 'Download progress'],
  ['No se pudo cargar la biblioteca.', 'Could not load the library.'],
  ['No se pudo abrir la configuración de teclas. Inténtalo de nuevo.', 'Could not open key settings. Please try again.'],
  ['Abriendo la biblioteca de canciones…', 'Opening the song library…'],
  ['Abriendo ese paquete…', 'Opening that pack…'],
  ['Cargando el juego…', 'Loading the game…'],
  ['No se pudo cargar el juego.', 'The game did not load.'],
  ['No se pudo cargar la biblioteca de canciones.', 'The song library did not load.'],
  ['Fallida', 'Failed'],
  ['Completada', 'Complete'],
  ['Baila al ritmo', 'Dance to the Beat'],
  ['No se pudo cargar este contenido.', 'Could not load this content.'],
  ['No se pudo reproducir este elemento.', 'The item could not be played.'],
  ['Desactivado', 'Off'],
  ['Clásicas', 'Classic'],
  ['Tomates', 'Tomatoes'],
  ['Principiante', 'Beginner'],
  ['Básica', 'Basic'],
  ['Fácil', 'Easy'],
  ['Intermedia', 'Medium'],
  ['Difícil', 'Difficult'],
  ['Difícil', 'Hard'],
  ['Experta', 'Expert'],
  ['Avanzada', 'Heavy'],
  ['Desafío', 'Challenge'],
  ['Desafío', 'Oni'],
  ['Edición', 'Edit'],
  ['Normal', 'Standard'],
  ['Infinita', 'Endless'],
  ['Otra', 'Another'],
  ['Cambiar al siguiente skin', 'Change to the next arrow skin'],
  ['Pulsa para cambiar al siguiente skin', 'Click to change to the next arrow skin']
];

const SPANISH_TO_ENGLISH = new Map(TRANSLATION_PAIRS.map(([spanish, english]) => [spanish, english]));
const ENGLISH_TO_SPANISH = new Map(TRANSLATION_PAIRS.map(([spanish, english]) => [english, spanish]));
const SPANISH_TO_JAPANESE = new Map([
  ['Límite de caché', 'キャッシュ容量'],
  ['Cambiar límite de caché', 'キャッシュ容量を変更'],
  ['Ilimitado', '無制限'],
  ['Aplicar', '適用'],
  ['Idioma', '言語'],
  ['Volver a la selección de canciones', '曲選択に戻る'],
  ['Vista previa de la canción', '曲のプレビュー'],
  ['Reproducir vista previa', 'プレビューを再生'],
  ['Pausar vista previa', 'プレビューを一時停止'],
  ['Posición de la vista previa', 'プレビューの再生位置'],
  ['Silenciar vista previa', 'プレビューをミュート'],
  ['Activar sonido', 'ミュートを解除'],
  ['Volumen de la vista previa', 'プレビューの音量'],
  ['Hora local', '現地時刻'],
  ['Configurar teclas y desplazamiento', 'キーとスクロール速度を設定'],
  ['Teclas', 'キー'],
  ['Entrar en pantalla completa', '全画面表示にする'],
  ['Salir de pantalla completa', '全画面表示を終了'],
  ['Mando conectado', 'ゲームパッド接続済み'],
  ['Elige una canción', '曲を選択'],
  ['Más jugadas', 'よくプレイする曲'],
  ['Las canciones que juegues aparecerán aquí.', 'プレイした曲がここに表示されます。'],
  ['Marca una dificultad como favorita en la biblioteca para guardarla.', 'ライブラリで譜面をお気に入りに登録すると、ここに保存されます。'],
  ['Abrir en Zenius-I-Vanisher', 'Zenius-I-Vanisherで開く'],
  ['Canción desconocida', '不明な曲'],
  ['🏠 Inicio', '🏠 ホーム'],
  ['Mostrar más', 'もっと見る'],
  ['Mostrar menos', '折りたたむ'],
  ['Buscar canciones', '曲を探す'],
  ['Recientes', '最近再生した曲'],
  ['Guardadas', '保存済み'],
  ['Listas principales', '人気ランキング'],
  ['Abrir un paquete', 'パックを開く'],
  ['Crear un simfile', 'Simfileを作成'],
  ['Tu navegador no admite la etiqueta de vídeo.', 'お使いのブラウザーは動画タグに対応していません。'],
  ['🎬 Convirtiendo vídeo...', '🎬 動画を変換中…'],
  ['Alternar pantalla completa (F)', '全画面表示を切り替え (F)'],
  ['Salir de pantalla completa (ESC o F)', '全画面表示を終了 (ESC または F)'],
  ['Velocidad', '速度'],
  ['Más lento ([)', '速度を下げる ([)'],
  ['Más rápido (])', '速度を上げる (])'],
  ['Más lento', '速度を下げる'],
  ['Más rápido', '速度を上げる'],
  ['Haz clic o usa WASD o las flechas del teclado', 'クリックするか、WASDキーまたは矢印キーを使ってください'],
  ['Haz clic o usa WASD o las flechas', 'クリックするか、WASDキーまたは矢印キーを使ってください'],
  ['✕ Cerrar', '✕ 閉じる'],
  ['📊 Puntaje', '📊 スコア'],
  ['Información de la canción seleccionada', '選択中の曲の情報'],
  ['Su información y dificultades aparecerán aquí. El reproductor estará junto al reloj.', '曲の情報と譜面がここに表示されます。プレーヤーは時計の横に表示されます。'],
  ['Datos de la canción', '曲の詳細'],
  ['Duración', '長さ'],
  ['Vida', 'ライフ'],
  ['Combo', 'コンボ'],
  ['Dificultades', '譜面'],
  ['Dificultad', '難易度'],
  ['No hay dificultades disponibles', '利用可能な譜面がありません'],
  ['No hay dificultades disponibles.', '利用可能な譜面がありません。'],
  ['Nivel', 'レベル'],
  ['Jugar', 'プレイ'],
  ['Puntuación', 'スコア'],
  ['Opciones de juego', 'ゲームオプション'],
  ['Cerrar opciones', 'オプションを閉じる'],
  ['Flechas', '矢印'],
  ['Clásicas', 'クラシック'],
  ['Tomates', 'トマト'],
  ['Conejito', 'ウサギ'],
  ['Velocidad de desplazamiento', 'スクロール速度'],
  ['Juego', 'ゲームプレイ'],
  ['Autoplay', 'オートプレイ'],
  ['El juego pulsa las notas automáticamente.', 'ノーツを自動で判定してプレイします。'],
  ['Alternar entre los modos X y C', 'XモードとCモードを切り替え'],
  ['Activar modo C', 'Cモードを有効にする'],
  ['Activar modo X', 'Xモードを有効にする'],
  ['Multiplicador X', 'X倍率'],
  ['Velocidad constante', '固定速度'],
  ['Fondos', '背景'],
  ['Cargar imágenes de fondo', '背景画像を読み込む'],
  ['Desactivado, el fondo del escenario será negro.', 'オフにすると、ステージの背景が黒になります。'],
  ['Opacidad del fondo', '背景の不透明度'],
  ['Oculto', '非表示'],
  ['Visible', '表示'],
  ['Pista de notas', 'ノーツレーン'],
  ['Opacidad', '不透明度'],
  ['Transparente', '透明'],
  ['Negro', '黒'],
  ['Visualizaciones musicales', '音楽ビジュアライザー'],
  ['Añade una animación que reacciona a la música sobre el fondo actual.', '現在の背景に、音楽に反応するアニメーションを重ねます。'],
  ['Desactivadas', 'オフ'],
  ['Deja visible solo la imagen de fondo.', '背景画像だけを表示します。'],
  ['Barras ecualizadoras', 'イコライザーバー'],
  ['Barras que responden a las frecuencias de la canción.', '曲の周波数に合わせて動くバーです。'],
  ['Ondas', '波形'],
  ['Ondas luminosas que siguen la forma del audio.', '音声の波形に沿って光る波です。'],
  ['Opacidad de la visualización', 'ビジュアライザーの不透明度'],
  ['Opaca', '不透明'],
  ['Modo de fusión', '合成モード'],
  ['Trama', 'スクリーン'],
  ['Multiplicar', '乗算'],
  ['Superponer', 'オーバーレイ'],
  ['Aclarar', '比較 (明)'],
  ['Diferencia', '差の絶対値'],
  ['Los cambios se guardan automáticamente.', '変更は自動的に保存されます。'],
  ['Configuración de teclas', 'キー設定'],
  ['Personaliza las direcciones y el desplazamiento de las flechas.', '矢印の方向とスクロール方法を設定します。'],
  ['Cerrar configuración', '設定を閉じる'],
  ['Desplazamiento de las flechas', '矢印の方向'],
  ['Dirección del desplazamiento', 'スクロール方向'],
  ['Subir', '上'],
  ['Bajar', '下'],
  ['Asignación de teclas', 'キー割り当て'],
  ['Espacio, [ ], la barra inversa y el acento grave están reservados para acciones. Pulsa una tecla asignada para quitarla.', 'スペース、[ ]、バックスラッシュ、バッククォートは操作用に予約されています。割り当て済みのキーを押すと解除できます。'],
  ['Restablecer', 'リセット'],
  ['Listo', '完了'],
  ['Izquierda', '左'],
  ['Abajo', '下'],
  ['Arriba', '上'],
  ['Derecha', '右'],
  ['Retroceso', 'バックスペース'],
  ['Tabulador', 'タブ'],
  ['Intro', 'エンター'],
  ['Mayús', 'シフト'],
  ['Espacio', 'スペース'],
  ['Escuchando…', '入力待ち…'],
  ['Añadir tecla', 'キーを追加'],
  ['Sin teclas asignadas', 'キーが割り当てられていません'],
  ['Se restauraron WASD y las flechas del teclado.', 'WASDキーと矢印キーを復元しました。'],
  ['Las flechas bajan por la pantalla.', '矢印は画面の上から下へ流れます。'],
  ['Las flechas suben por la pantalla.', '矢印は画面の下から上へ流れます。'],
  ['No se pudo asignar esa tecla.', 'そのキーは割り当てできません。'],
  ['Resultado', 'リザルト'],
  ['Salud agotada', 'ライフがなくなりました'],
  ['Resumen de juicios', '判定結果'],
  ['Combo obtenido', '最大コンボ'],
  ['Porcentaje', '達成率'],
  ['Puntaje', 'スコア'],
  ['Canción', '曲'],
  ['Fondo de la canción', '曲の背景'],
  ['Jugar de nuevo', 'もう一度プレイ'],
  ['Seleccionar música', '曲を選ぶ'],
  ['Desconocido', '不明'],
  ['Notas', 'ノーツ'],
  ['Maravilloso', 'マーベラス'],
  ['Perfecto', 'パーフェクト'],
  ['Genial', 'グレート'],
  ['Bien', 'グッド'],
  ['Boo', 'ブー'],
  ['Fallo', 'ミス'],
  ['🏆 ¡Primera marca!', '🏆 初クリア！'],
  ['🏆 ¡Nuevo récord personal!', '🏆 自己ベスト更新！'],
  ['Elige otra canción', '別の曲を選ぶ'],
  ['Reintentar', '再試行'],
  ['Iniciar', '開始'],
  ['Gráfico', '譜面'],
  ['Preparando el audio…', '音声を準備中…'],
  ['Preparando el gráfico', '譜面を準備中'],
  ['Preparando el audio', '音声を準備中'],
  ['Probando otra descarga', '別の方法でダウンロード中'],
  ['Buscando…', '検索中…'],
  ['Borrador guardado', '下書きを保存しました'],
  ['Descarga fallida', 'ダウンロードに失敗しました'],
  ['No se pudo abrir ese paquete', 'パックを開けませんでした'],
  ['No se puede jugar este gráfico aquí', 'この譜面はここではプレイできません'],
  ['Este simfile no tiene gráficos jugables. Prueba con otra canción.', 'このSimfileにはプレイ可能な譜面がありません。別の曲をお試しください。'],
  ['Este paquete no tiene gráficos Dance-Single para jugar.', 'このパックにはプレイ可能なDance-Single譜面がありません。'],
  ['Este paquete no tiene música. Añade un archivo ogg o mp3 en el editor.', 'このパックには音楽がありません。エディターでoggまたはmp3ファイルを追加してください。'],
  ['No se pudo leer este gráfico.', '譜面を読み込めませんでした。'],
  ['No se encontró ese borrador del editor en este dispositivo.', 'このデバイスにエディターの下書きが見つかりません。'],
  ['Algo salió mal. Inténtalo de nuevo o elige otra canción.', '問題が発生しました。もう一度試すか、別の曲を選んでください。'],
  ['El proxy de descarga bloqueó este archivo de audio. Pulsa Reintentar o elige otra canción.', 'ダウンロードプロキシがこの音声ファイルをブロックしました。「再試行」を押すか、別の曲を選んでください。'],
  ['No se pudo descargar esta canción (la URL del archivo no es válida). Pulsa Reintentar o prueba otra canción.', '曲をダウンロードできませんでした（ファイルURLが無効です）。「再試行」を押すか、別の曲をお試しください。'],
  ['No se pudo descargar esta canción mediante ningún proxy. Pulsa Reintentar o prueba otra canción.', 'どのプロキシからも曲をダウンロードできませんでした。「再試行」を押すか、別の曲をお試しください。'],
  ['No se pudo descargar el audio de esta canción. Pulsa Reintentar o elige otra.', 'この曲の音声をダウンロードできませんでした。「再試行」を押すか、別の曲を選んでください。'],
  ['La caché de audio del navegador no está disponible.', 'ブラウザーの音声キャッシュを利用できません。'],
  ['El vídeo de fondo todavía se está convirtiendo', '背景動画を変換中です'],
  ['¡Elige tu música!', '曲を選ぼう！'],
  ['Cerrar', '閉じる'],
  ['Música descargada', 'ダウンロードした曲'],
  ['Borrar todo', 'すべて削除'],
  ['Buscar', '検索'],
  ['Colecciones', 'コレクション'],
  ['Favoritos', 'お気に入り'],
  ['Título de canción o artista', '曲名またはアーティスト'],
  ['Título de canción o artista...', '曲名またはアーティスト…'],
  ['Filtrar esta lista', 'このリストを絞り込む'],
  ['Inicio', 'ホーム'],
  ['Cargando contenido...', 'コンテンツを読み込み中…'],
  ['Cargando listas…', 'リストを読み込み中…'],
  ['Cargando las listas más recientes y principales…', '最新リストと人気リストを読み込み中…'],
  ['No se encontraron canciones en esta lista.', 'このリストに曲が見つかりません。'],
  ['No se pudieron cargar algunas listas de Zenius. Inténtalo de nuevo más tarde.', '一部のZeniusリストを読み込めませんでした。しばらくしてからもう一度お試しください。'],
  ['Tiene vídeo', '動画あり'],
  ['Vídeo', '動画'],
  ['Categoría', 'カテゴリ'],
  ['Colección', 'コレクション'],
  ['Cargando...', '読み込み中…'],
  ['Cargando…', '読み込み中…'],
  ['No se encontró contenido', 'コンテンツが見つかりません'],
  ['Esta carpeta está vacía o no se pudo interpretar su contenido.', 'このフォルダーは空か、内容を解析できませんでした。'],
  ['No se encontraron resultados', '結果が見つかりません'],
  ['Prueba a cambiar los términos de búsqueda.', '検索語を変えてみてください。'],
  ['Error:', 'エラー：'],
  ['Sin resultados', '結果なし'],
  ['Todavía no tienes canciones favoritas', 'お気に入りの曲はまだありません'],
  ['Marca una canción como favorita para guardarla. Solo estará disponible en este dispositivo.', '曲をお気に入りに登録して保存できます。このデバイスでのみ利用できます。'],
  ['Quitar', '削除'],
  ['Añadir', '追加'],
  ['Quitar de las colecciones favoritas', 'お気に入りコレクションから削除'],
  ['Añadir a las colecciones favoritas', 'お気に入りコレクションに追加'],
  ['Canciones descargadas', 'ダウンロードした曲'],
  ['¿Quieres borrar todas las canciones descargadas de este navegador?', 'このブラウザーからダウンロード済みの曲をすべて削除しますか？'],
  ['No hay canciones descargadas guardadas.', '保存されたダウンロード曲はありません。'],
  ['Selector de canciones', '曲セレクター'],
  ['Canciones', '曲'],
  ['Error', 'エラー'],
  ['No se pudo iniciar la canción. Inténtalo de nuevo.', '曲を開始できませんでした。もう一度お試しください。'],
  ['Preparando la partida…', 'ゲームを準備中…'],
  ['Descargando información de la canción…', '曲の情報を読み込んでいます…'],
  ['Descargando audio…', '音声をダウンロード中…'],
  ['Descargando otro formato de audio…', '別の音声形式をダウンロード中…'],
  ['Descargando paquete de canción…', '曲パックをダウンロード中…'],
  ['Guardando canción en la caché…', '曲をキャッシュに保存中…'],
  ['Preparando audio…', '音声を準備中…'],
  ['Cargando audio guardado…', '保存済みの音声を読み込み中…'],
  ['Progreso de descarga', 'ダウンロードの進行状況'],
  ['No se pudo cargar la biblioteca.', 'ライブラリを読み込めませんでした。'],
  ['No se pudo abrir la configuración de teclas. Inténtalo de nuevo.', 'キー設定を開けませんでした。もう一度お試しください。'],
  ['Abriendo la biblioteca de canciones…', '曲ライブラリを開いています…'],
  ['Abriendo ese paquete…', 'パックを開いています…'],
  ['Cargando el juego…', 'ゲームを読み込み中…'],
  ['No se pudo cargar el juego.', 'ゲームを読み込めませんでした。'],
  ['No se pudo cargar la biblioteca de canciones.', '曲ライブラリを読み込めませんでした。'],
  ['Fallida', '失敗'],
  ['Completada', '完了'],
  ['Baila al ritmo', 'リズムに乗ろう'],
  ['No se pudo cargar este contenido.', 'コンテンツを読み込めませんでした。'],
  ['No se pudo reproducir este elemento.', 'この項目を再生できませんでした。'],
  ['Desactivado', 'オフ'],
  ['Principiante', '初心者'],
  ['Básica', '初級'],
  ['Fácil', '簡単'],
  ['Intermedia', '中級'],
  ['Difícil', '難しい'],
  ['Experta', 'エキスパート'],
  ['Avanzada', '上級'],
  ['Desafío', 'チャレンジ'],
  ['Edición', '編集'],
  ['Normal', '標準'],
  ['Infinita', 'エンドレス'],
  ['Otra', 'その他'],
  ['Cambiar al siguiente skin', '次の矢印スキンに切り替え'],
  ['Pulsa para cambiar al siguiente skin', 'クリックして次の矢印スキンに切り替え']
]);
const ENGLISH_TO_JAPANESE = new Map(
  TRANSLATION_PAIRS.map(([spanish, english]) => [english, SPANISH_TO_JAPANESE.get(spanish)])
    .filter(([, japanese]) => japanese !== undefined)
);
ENGLISH_TO_JAPANESE.set('Oni', '鬼');
// Some StepMania chart names share a Spanish label. Use the standard English
// label on the way out, but preserve the chart-specific label coming back.
SPANISH_TO_ENGLISH.set('Difícil', 'Difficult');
SPANISH_TO_ENGLISH.set('Desafío', 'Challenge');
ENGLISH_TO_SPANISH.set('Hard', 'Difícil');
ENGLISH_TO_SPANISH.set('Oni', 'Desafío');
const textRecords = new WeakMap();
const attributeRecords = new WeakMap();
const observedRoots = new WeakSet();
let language = 'es';

export function getLanguage() {
  return language;
}

export function translate(value, targetLanguage = language) {
  const text = String(value ?? '');
  if (targetLanguage === 'ja') {
    const exact = SPANISH_TO_JAPANESE.get(text) ?? ENGLISH_TO_JAPANESE.get(text);
    if (exact !== undefined) return exact;
    return translateDynamicJapanese(text) ?? text;
  }

  const dictionary = targetLanguage === 'en' ? SPANISH_TO_ENGLISH : ENGLISH_TO_SPANISH;
  const exact = dictionary.get(text);
  if (exact !== undefined) return exact;

  if (targetLanguage === 'en') {
    let match = text.match(/^(\d+)\s+elementos?$/i);
    if (match) return `${match[1]} item${match[1] === '1' ? '' : 's'}`;
    match = text.match(/^(\d+)\s+resultados?$/i);
    if (match) return `${match[1]} result${match[1] === '1' ? '' : 's'}`;
    match = text.match(/^(\d+)\s+canciones?$/i);
    if (match) return `${match[1]} song${match[1] === '1' ? '' : 's'}`;
    match = text.match(/^(\d+)\s+notas?$/i);
    if (match) return `${match[1]} note${match[1] === '1' ? '' : 's'}`;
    match = text.match(/^Favoritos\s*\((\d+)\)$/i);
    if (match) return `Favorites (${match[1]})`;
    match = text.match(/^Cache:\s*(.+)$/i);
    if (match) return `Cache: ${match[1]}`;
    match = text.match(/^Caché:\s*(.+)$/i);
    if (match) return `Cache: ${match[1]}`;
    match = text.match(/^(.+) usados de (.+)$/i);
    if (match) return `${match[1]} used of ${match[2]}`;
    match = text.match(/^(.+)\s+usados?$/i);
    if (match) return `${match[1]} used`;
    match = text.match(/^(.+)\s+utilizados?$/i);
    if (match) return `${match[1]} used`;
    match = text.match(/^No se pudo actualizar el límite de caché: (.+)$/i);
    if (match) return `Could not update cache limit: ${translate(match[1], 'en')}`;
    match = text.match(/^Buscar:\s*(.+)$/i);
    if (match) return `Search: ${match[1]}`;
    match = text.match(/^Pulsa una tecla para (.+)…$/i);
    if (match) return `Press a key for ${translate(match[1], 'en').toLowerCase()}…`;
    match = text.match(/^Se quitó (.+)\.$/i);
    if (match) return `${translate(match[1], 'en')} was unbound.`;
    match = text.match(/^Se asignó (.+)\.$/i);
    if (match) return `${translate(match[1], 'en')} was assigned.`;
    match = text.match(/^(.+) está reservada para acciones del juego \(jugar, velocidad y ritmo\)\.$/i);
    if (match) return `${translate(match[1], 'en')} is reserved for game actions (play, speed, and scroll).`;
    match = text.match(/^Favoritos, (\d+) canciones?$/i);
    if (match) return `${match[1]} favorite song${match[1] === '1' ? '' : 's'}`;
    match = text.match(/^Mejor nota: (.+), (.+)$/i);
    if (match) return `Best grade: ${match[1]}, ${match[2]}`;
    match = text.match(/^Nota (.+)$/i);
    if (match) return `Grade ${match[1]}`;
    match = text.match(/^BG de (.+)$/i);
    if (match) return `Background for ${match[1]}`;
    match = text.match(/^Fondo de (.+)$/i);
    if (match) return `Background for ${match[1]}`;
    match = text.match(/^Preview (.+)$/i);
    if (match) return `Preview ${match[1]}`;
    match = text.match(/^Save (.+)$/i);
    if (match) return `Save ${match[1]}`;
    match = text.match(/^Quitar (.+) de la caché$/i);
    if (match) return `Remove ${match[1]} from cache`;
    match = text.match(/^Quitar (.+)$/i);
    if (match) {
      const label = /^(Tecla|Teclado numérico)\s/i.test(match[1])
        ? translate(match[1], 'en')
        : match[1];
      return `Remove ${label}`;
    }
    match = text.match(/^Teclado numérico (.+)$/i);
    if (match) return `Numpad ${match[1]}`;
    match = text.match(/^Tecla (.+)$/i);
    if (match) return `Key ${match[1]}`;
    match = text.match(/^Flechas: (.+)$/i);
    if (match) return `Arrows: ${translate(match[1], 'en')}`;
    match = text.match(/^Velocidad: (.+)$/i);
    if (match) return `Speed: ${match[1]}`;
    match = text.match(/^(.+)\. Pulsa para cambiar al siguiente skin$/i);
    if (match) return `${match[1]}. Click to change to the next arrow skin`;
    match = text.match(/^(.+) Actualiza la página e inténtalo de nuevo\.$/i);
    if (match) return `${translate(match[1], 'en')} Refresh the page and try again.`;
    match = text.match(/^Iniciar · (.+)$/i);
    if (match) return `Start · ${translateDifficultyPrefix(match[1], 'en')}`;
    match = text.match(/^Vista previa de (.+)$/i);
    if (match) return `Preview ${match[1]}`;
    match = text.match(/^Guardar (.+)$/i);
    if (match) return `Save ${match[1]}`;
    match = text.match(/^Buscar: “(.+)”$/i);
    if (match) return `Search: “${match[1]}”`;
    match = text.match(/^No hay resultados para “(.+)”\. Prueba otra escritura o explora Colecciones\.$/i);
    if (match) return `No results for “${match[1]}”. Try another spelling or browse Collections.`;
    match = text.match(/^La búsqueda ha fallado: (.+)\. Inténtalo de nuevo en unos segundos\.$/i);
    if (match) return `Search failed: ${match[1]}. Try again shortly.`;
    match = text.match(/^Mejor nota en esta dificultad: (.+)$/i);
    if (match) return `Best grade on this difficulty: ${match[1]}`;
    match = text.match(/^Canción (.+)$/i);
    if (match) return `Song ${match[1]}`;
    match = text.match(/^Guardando (.+) en la caché…$/i);
    if (match) return `Saving ${match[1]} to cache…`;
    match = text.match(/^(.+) guardada en la caché\.$/i);
    if (match) return `${match[1]} saved to cache.`;
    match = text.match(/^No se pudo guardar (.+) en la caché: (.+)$/i);
    if (match) return `Could not save ${match[1]} to cache: ${translate(match[2], 'en')}`;
    match = text.match(/^No se pudo borrar la caché: (.+)$/i);
    if (match) return `Could not clear cache: ${translate(match[1], 'en')}`;
    match = text.match(/^No se pudo leer la caché: (.+)$/i);
    if (match) return `Could not read cache: ${translate(match[1], 'en')}`;
    match = text.match(/^No se pudo cargar la lista de canciones: (.+)$/i);
    if (match) return `Could not load the song list: ${translate(match[1], 'en')}`;
  } else {
    let match = text.match(/^(\d+)\s+items?$/i);
    if (match) return `${match[1]} ${match[1] === '1' ? 'elemento' : 'elementos'}`;
    match = text.match(/^(\d+)\s+results?$/i);
    if (match) return `${match[1]} ${match[1] === '1' ? 'resultado' : 'resultados'}`;
    match = text.match(/^(\d+)\s+songs?$/i);
    if (match) return `${match[1]} ${match[1] === '1' ? 'canción' : 'canciones'}`;
    match = text.match(/^(\d+)\s+notes?$/i);
    if (match) return `${match[1]} ${match[1] === '1' ? 'nota' : 'notas'}`;
    match = text.match(/^Favorites\s*\((\d+)\)$/i);
    if (match) return `Favoritos (${match[1]})`;
    match = text.match(/^Cache:\s*(.+)$/i);
    if (match) return `Caché: ${match[1]}`;
    match = text.match(/^(.+) used of (.+)$/i);
    if (match) return `${match[1]} usados de ${match[2]}`;
    match = text.match(/^(.+)\s+used$/i);
    if (match) return `${match[1]} usados`;
    match = text.match(/^Could not update cache limit: (.+)$/i);
    if (match) return `No se pudo actualizar el límite de caché: ${translate(match[1], 'es')}`;
    match = text.match(/^Search:\s*(.+)$/i);
    if (match) return `Buscar: ${match[1]}`;
    match = text.match(/^Press a key for (.+)…$/i);
    if (match) return `Pulsa una tecla para ${translate(match[1], 'es').toLowerCase()}…`;
    match = text.match(/^(.+) was unbound\.$/i);
    if (match) return `Se quitó ${translate(match[1], 'es')}.`;
    match = text.match(/^(.+) was assigned\.$/i);
    if (match) return `Se asignó ${translate(match[1], 'es')}.`;
    match = text.match(/^(.+) is reserved for game actions \(play, speed, and scroll\)\.$/i);
    if (match) return `${translate(match[1], 'es')} está reservada para acciones del juego (jugar, velocidad y ritmo).`;
    match = text.match(/^(\d+) favorite songs?$/i);
    if (match) return `Favoritos, ${match[1]} ${match[1] === '1' ? 'canción' : 'canciones'}`;
    match = text.match(/^Best grade: (.+), (.+)$/i);
    if (match) return `Mejor nota: ${match[1]}, ${match[2]}`;
    match = text.match(/^Grade (.+)$/i);
    if (match) return `Nota ${match[1]}`;
    match = text.match(/^Background for (.+)$/i);
    if (match) return `Fondo de ${match[1]}`;
    match = text.match(/^BG de (.+)$/i);
    if (match) return `Fondo de ${match[1]}`;
    match = text.match(/^Preview (.+)$/i);
    if (match) return `Vista previa de ${match[1]}`;
    match = text.match(/^Save (.+)$/i);
    if (match) return `Guardar ${match[1]}`;
    match = text.match(/^Start · (.+)$/i);
    if (match) return `Iniciar · ${translateDifficultyPrefix(match[1], 'es')}`;
    match = text.match(/^Search: “(.+)”$/i);
    if (match) return `Buscar: “${match[1]}”`;
    match = text.match(/^No results for “(.+)”\. Try another spelling or browse Collections\.$/i);
    if (match) return `No hay resultados para “${match[1]}”. Prueba otra escritura o explora Colecciones.`;
    match = text.match(/^Search failed: (.+)\. Try again shortly\.$/i);
    if (match) return `La búsqueda ha fallado: ${match[1]}. Inténtalo de nuevo en unos segundos.`;
    match = text.match(/^Song (.+)$/i);
    if (match) return `Canción ${match[1]}`;
    match = text.match(/^Saving (.+) to cache…$/i);
    if (match) return `Guardando ${match[1]} en la caché…`;
    match = text.match(/^(.+) saved to cache\.$/i);
    if (match) return `${match[1]} guardada en la caché.`;
    match = text.match(/^Could not save (.+) to cache: (.+)$/i);
    if (match) return `No se pudo guardar ${match[1]} en la caché: ${translate(match[2], 'es')}`;
    match = text.match(/^Could not clear cache: (.+)$/i);
    if (match) return `No se pudo borrar la caché: ${translate(match[1], 'es')}`;
    match = text.match(/^Could not read cache: (.+)$/i);
    if (match) return `No se pudo leer la caché: ${translate(match[1], 'es')}`;
    match = text.match(/^Could not load the song list: (.+)$/i);
    if (match) return `No se pudo cargar la lista de canciones: ${translate(match[1], 'es')}`;
    match = text.match(/^Remove (.+) from cache$/i);
    if (match) return `Quitar ${match[1]} de la caché`;
    match = text.match(/^Remove (.+)$/i);
    if (match) {
      const label = /^(Key|Numpad)\s/i.test(match[1])
        ? translate(match[1], 'es')
        : match[1];
      return `Quitar ${label}`;
    }
    match = text.match(/^Best grade on this difficulty: (.+)$/i);
    if (match) return `Mejor nota en esta dificultad: ${match[1]}`;
    match = text.match(/^Numpad (.+)$/i);
    if (match) return `Teclado numérico ${match[1]}`;
    match = text.match(/^Key (.+)$/i);
    if (match) return `Tecla ${match[1]}`;
    match = text.match(/^Arrows: (.+)$/i);
    if (match) return `Flechas: ${translate(match[1], 'es')}`;
    match = text.match(/^Speed: (.+)$/i);
    if (match) return `Velocidad: ${match[1]}`;
    match = text.match(/^(.+)\. Click to change to the next arrow skin$/i);
    if (match) return `${match[1]}. Pulsa para cambiar al siguiente skin`;
    match = text.match(/^(.+) Refresh the page and try again\.$/i);
    if (match) return `${translate(match[1], 'es')} Actualiza la página e inténtalo de nuevo.`;
    match = text.match(/^Search \(no matches\)$/i);
    if (match) return 'Búsqueda (sin coincidencias)';
  }
  return text;
}

function translateDynamicJapanese(text) {
  let match = text.match(/^(\d+)\s+(?:elementos?|items?)$/i);
  if (match) return `${match[1]} 項目`;
  match = text.match(/^(\d+)\s+(?:resultados?|results?)$/i);
  if (match) return `${match[1]} 件`;
  match = text.match(/^(\d+)\s+(?:canciones?|songs?)$/i);
  if (match) return `${match[1]} 曲`;
  match = text.match(/^(\d+)\s+(?:notas?|notes?)$/i);
  if (match) return `${match[1]} ノーツ`;
  match = text.match(/^(?:Favoritos|Favorites)\s*\((\d+)\)$/i);
  if (match) return `お気に入り (${match[1]})`;
  match = text.match(/^(?:Cache|Caché):\s*(.+)$/i);
  if (match) return `キャッシュ: ${match[1]}`;
  match = text.match(/^(.+) usados? de (.+)$/i) || text.match(/^(.+) used of (.+)$/i);
  if (match) return `${match[1]} / ${match[2]} 使用済み`;
  match = text.match(/^(.+)\s+(?:usados?|utilizados?|used)$/i);
  if (match) return `${match[1]} 使用済み`;
  match = text.match(/^(?:Buscar|Search):\s*(.+)$/i);
  if (match) return `検索: ${match[1]}`;
  match = text.match(/^Pulsa una tecla para (.+)…$/i);
  if (match) return `${translate(match[1], 'ja')} に割り当てるキーを押してください…`;
  match = text.match(/^Press a key for (.+)…$/i);
  if (match) return `${translate(match[1], 'ja')} に割り当てるキーを押してください…`;
  match = text.match(/^Se quitó (.+)\.$/i) || text.match(/^(.+) was unbound\.$/i);
  if (match) return `${translate(match[1], 'ja')} のキー割り当てを解除しました。`;
  match = text.match(/^Se asignó (.+)\.$/i) || text.match(/^(.+) was assigned\.$/i);
  if (match) return `${translate(match[1], 'ja')} を割り当てました。`;
  match = text.match(/^(.+) está reservada para acciones del juego \(jugar, velocidad y ritmo\)\.$/i);
  if (match) return `${translate(match[1], 'ja')} はプレイ、速度、スクロール操作に予約されています。`;
  match = text.match(/^(.+) is reserved for game actions \(play, speed, and scroll\)\.$/i);
  if (match) return `${translate(match[1], 'ja')} はプレイ、速度、スクロール操作に予約されています。`;
  match = text.match(/^Favoritos, (\d+) canciones?$/i) || text.match(/^(\d+) favorite songs?$/i);
  if (match) return `お気に入り: ${match[1]} 曲`;
  match = text.match(/^Mejor nota: (.+), (.+)$/i) || text.match(/^Best grade: (.+), (.+)$/i);
  if (match) return `最高評価: ${match[1]}、${match[2]}`;
  match = text.match(/^Nota (.+)$/i) || text.match(/^Grade (.+)$/i);
  if (match) return `評価 ${match[1]}`;
  match = text.match(/^(?:BG de|Fondo de|Background for) (.+)$/i);
  if (match) return `背景: ${match[1]}`;
  match = text.match(/^Preview (.+)$/i) || text.match(/^Vista previa de (.+)$/i);
  if (match) return `プレビュー: ${match[1]}`;
  match = text.match(/^Save (.+)$/i) || text.match(/^Guardar (.+)$/i);
  if (match) return `${match[1]} を保存`;
  match = text.match(/^Quitar (.+) de la caché$/i);
  if (match) return `キャッシュから ${match[1]} を削除`;
  match = text.match(/^Remove (.+) from cache$/i);
  if (match) return `キャッシュから ${match[1]} を削除`;
  match = text.match(/^Quitar (.+)$/i) || text.match(/^Remove (.+)$/i);
  if (match) return `${match[1]} を削除`;
  match = text.match(/^Teclado numérico (.+)$/i) || text.match(/^Numpad (.+)$/i);
  if (match) return `テンキー ${match[1]}`;
  match = text.match(/^Tecla (.+)$/i) || text.match(/^Key (.+)$/i);
  if (match) return `キー ${match[1]}`;
  match = text.match(/^Flechas: (.+)$/i) || text.match(/^Arrows: (.+)$/i);
  if (match) return `矢印: ${translate(match[1], 'ja')}`;
  match = text.match(/^Velocidad: (.+)$/i) || text.match(/^Speed: (.+)$/i);
  if (match) return `速度: ${match[1]}`;
  match = text.match(/^(.+)\. Pulsa para cambiar al siguiente skin$/i);
  if (match) return `${match[1]}。クリックして次の矢印スキンに切り替え`;
  match = text.match(/^(.+)\. Click to change to the next arrow skin$/i);
  if (match) return `${match[1]}。クリックして次の矢印スキンに切り替え`;
  match = text.match(/^(.+) Actualiza la página e inténtalo de nuevo\.$/i);
  if (match) return `${translate(match[1], 'ja')} ページを再読み込みして、もう一度お試しください。`;
  match = text.match(/^(.+) Refresh the page and try again\.$/i);
  if (match) return `${translate(match[1], 'ja')} ページを再読み込みして、もう一度お試しください。`;
  match = text.match(/^(?:Iniciar|Start) · (.+)$/i);
  if (match) return `開始 · ${translateDifficultyPrefix(match[1], 'ja')}`;
  match = text.match(/^Vista previa de (.+)$/i);
  if (match) return `プレビュー: ${match[1]}`;
  match = text.match(/^Search: “(.+)”$/i) || text.match(/^Buscar: “(.+)”$/i);
  if (match) return `検索: “${match[1]}”`;
  match = text.match(/^No hay resultados para “(.+)”\. Prueba otra escritura o explora Colecciones\.$/i);
  if (match) return `“${match[1]}”の検索結果はありません。別の語句を試すか、コレクションを見てください。`;
  match = text.match(/^No results for “(.+)”\. Try another spelling or browse Collections\.$/i);
  if (match) return `“${match[1]}”の検索結果はありません。別の語句を試すか、コレクションを見てください。`;
  match = text.match(/^La búsqueda ha fallado: (.+)\. Inténtalo de nuevo en unos segundos\.$/i);
  if (match) return `検索に失敗しました: ${match[1]}。しばらくしてからもう一度お試しください。`;
  match = text.match(/^Search failed: (.+)\. Try again shortly\.$/i);
  if (match) return `検索に失敗しました: ${match[1]}。しばらくしてからもう一度お試しください。`;
  match = text.match(/^Canción (.+)$/i) || text.match(/^Song (.+)$/i);
  if (match) return `曲: ${match[1]}`;
  match = text.match(/^Guardando (.+) en la caché…$/i) || text.match(/^Saving (.+) to cache…$/i);
  if (match) return `${match[1]} をキャッシュに保存中…`;
  match = text.match(/^(.+) guardada en la caché\.$/i) || text.match(/^(.+) saved to cache\.$/i);
  if (match) return `${match[1]} をキャッシュに保存しました。`;
  match = text.match(/^No se pudo guardar (.+) en la caché: (.+)$/i);
  if (match) return `${match[1]} をキャッシュに保存できませんでした: ${translate(match[2], 'ja')}`;
  match = text.match(/^Could not save (.+) to cache: (.+)$/i);
  if (match) return `${match[1]} をキャッシュに保存できませんでした: ${translate(match[2], 'ja')}`;
  match = text.match(/^No se pudo borrar la caché: (.+)$/i) || text.match(/^Could not clear cache: (.+)$/i);
  if (match) return `キャッシュを削除できませんでした: ${translate(match[1], 'ja')}`;
  match = text.match(/^No se pudo leer la caché: (.+)$/i) || text.match(/^Could not read cache: (.+)$/i);
  if (match) return `キャッシュを読み込めませんでした: ${translate(match[1], 'ja')}`;
  match = text.match(/^No se pudo cargar la lista de canciones: (.+)$/i) || text.match(/^Could not load the song list: (.+)$/i);
  if (match) return `曲リストを読み込めませんでした: ${translate(match[1], 'ja')}`;
  return null;
}

function translateDifficultyPrefix(value, targetLanguage) {
  const match = String(value).match(/^([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)(.*)$/);
  if (!match) return value;
  return `${translate(match[1], targetLanguage)}${match[2]}`;
}

function translatedTextNode(node) {
  const value = node.nodeValue || '';
  if (!/[a-záéíóúüñ]/i.test(value)) return;
  if (node.parentElement?.closest(USER_CONTENT_SELECTOR)) return;
  const existing = textRecords.get(node);
  const source = existing && value === existing.rendered ? existing.source : value;
  const whitespace = source.match(/^(\s*)([\s\S]*?)(\s*)$/);
  const result = whitespace
    ? `${whitespace[1]}${translate(whitespace[2])}${whitespace[3]}`
    : translate(source);
  textRecords.set(node, { source, rendered: result });
  if (result !== value) node.nodeValue = result;
}

function translatedAttribute(element, name) {
  if (element.closest?.(USER_CONTENT_SELECTOR)) return;
  if (name === 'alt' && element.tagName === 'IMG') return;
  const value = element.getAttribute(name);
  if (value == null) return;
  let records = attributeRecords.get(element);
  if (!records) {
    records = new Map();
    attributeRecords.set(element, records);
  }
  const existing = records.get(name);
  const source = existing && value === existing.rendered ? existing.source : value;
  const result = translate(source);
  records.set(name, { source, rendered: result });
  if (result !== value) element.setAttribute(name, result);
}

const LOCALIZED_ATTRIBUTES = ['title', 'aria-label', 'placeholder', 'alt'];
const USER_CONTENT_SELECTOR = [
  '#title',
  '#selected-song-title',
  '#selected-song-artist',
  '#fs-song-title',
  '#fs-song-artist',
  '#game-over-song-title',
  '.song-card-title',
  '.content-item h3',
  '.simfile-subtitle',
  '.song-cache-row-copy',
  '.zenius-spotlight-title-link',
  '.sm-home-chip',
  '.breadcrumb-item:not([data-path=""])'
].join(',');

function translateTree(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    translatedTextNode(node);
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE && node.nodeType !== Node.DOCUMENT_NODE && node.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
  if (node.nodeType === Node.ELEMENT_NODE) {
    for (const name of LOCALIZED_ATTRIBUTES) translatedAttribute(node, name);
    if (node.shadowRoot) observeTranslations(node.shadowRoot);
  }
  for (const child of node.childNodes) translateTree(child);
}

export function observeTranslations(root) {
  if (!root) return;
  translateTree(root);
  if (observedRoots.has(root)) return;
  observedRoots.add(root);
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'characterData') {
        translatedTextNode(record.target);
      } else if (record.type === 'attributes') {
        translatedAttribute(record.target, record.attributeName);
      } else {
        record.addedNodes.forEach((node) => translateTree(node));
      }
    }
  });
  observer.observe(root, {
    attributes: true,
    attributeFilter: LOCALIZED_ATTRIBUTES,
    childList: true,
    characterData: true,
    subtree: true
  });
}

export function setLanguage(nextLanguage) {
  language = nextLanguage === 'en' || nextLanguage === 'ja' ? nextLanguage : 'es';
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Keep the current language for this page when storage is unavailable.
  }
  document.documentElement.lang = language;
  const selector = document.getElementById('language-selector');
  if (selector && selector.value !== language) selector.value = language;
  const titles = {
    es: 'StepMania Personal — Juego de ritmo en el navegador',
    en: 'StepMania Personal — Browser Rhythm Game',
    ja: 'StepMania Personal — ブラウザーリズムゲーム'
  };
  document.title = titles[language];
  observeTranslations(document);
  window.dispatchEvent(new CustomEvent(LANGUAGE_CHANGE_EVENT, { detail: { language } }));
}

export function initializeLanguage() {
  const selector = document.getElementById('language-selector');
  let storedLanguage = 'es';
  try {
    const savedLanguage = localStorage.getItem(STORAGE_KEY);
    storedLanguage = ['es', 'en', 'ja'].includes(savedLanguage) ? savedLanguage : 'es';
  } catch {
    // Use Spanish as the default when browser storage is unavailable.
  }
  if (selector) {
    selector.addEventListener('change', () => setLanguage(selector.value));
  }
  setLanguage(storedLanguage);
}
