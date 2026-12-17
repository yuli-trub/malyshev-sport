<?php
/**
 * Приём заявки с сайта. Первичная запись — здесь, на российском хостинге:
 * файл data/leads.csv и письмо. Уведомление в мессенджер — только после записи.
 *
 * Перед публикацией: заполнить $TO_EMAIL, закрыть папку data/ от скачивания
 * (см. data/.htaccess), проверить, что почта с хостинга уходит.
 */

header('Content-Type: application/json; charset=utf-8');

// Настройки лежат в data/config.php — он вне репозитория, в нём токен бота.
$cfg = is_file(__DIR__ . '/data/config.php') ? (include __DIR__ . '/data/config.php') : [];
$TO_EMAIL = $cfg['mail_to']   ?? '';   // куда слать заявки; пусто — письмо не отправляется
$FROM     = $cfg['mail_from'] ?? '';
$DATA_DIR = __DIR__ . '/data';

// Уведомление в Telegram. tg_full = true — в сообщение попадают имя и телефон;
// это передача персональных данных через мессенджер, она названа в политике и в согласии.
$TG_TOKEN = $cfg['tg_token'] ?? '';
$TG_CHAT  = $cfg['tg_chat']  ?? '';
$TG_FULL  = !empty($cfg['tg_full']);

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'method']);
    exit;
}

function field($key, $max = 500) {
    $v = isset($_POST[$key]) ? trim((string)$_POST[$key]) : '';
    $v = preg_replace('/[\x00-\x1F\x7F]/u', ' ', $v);
    return mb_substr($v, 0, $max);
}

$name      = field('name', 120);
$phone     = field('phone', 40);
$messenger = field('messenger', 40);
$age       = field('age', 20);
$about     = field('about', 1500);
$agree     = isset($_POST['agree']) && $_POST['agree'] === '1';

if ($name === '' || $phone === '' || !$agree) {
    http_response_code(422);
    echo json_encode(['ok' => false, 'error' => 'validation']);
    exit;
}

/* Отсев роботов. Галочку согласия бот ставит так же легко, как человек,
   поэтому нужны признаки, которые человек не воспроизводит.
   Отсеянное не теряем: пишем в data/spam.csv с причиной. Если сюда однажды
   попадёт настоящая заявка, её можно будет найти и разобрать.
   Роботу отвечаем «ok», чтобы он считал задачу выполненной и не повторял. */
$trap  = field('website', 200);
$ts    = (int) field('ts', 20);
$ageMs = $ts > 0 ? (microtime(true) * 1000 - $ts) : null;
$text  = $name . ' ' . $about;

$why = [];
if ($trap !== '') {
    $why[] = 'заполнено скрытое поле';
}
if ($ageMs !== null && $ageMs < 3000) {
    $why[] = 'отправлено быстрее трёх секунд';
}
if (preg_match('~https?://|www\.~iu', $text)) {
    $why[] = 'ссылка в заявке';
}
// Домен без «http» — так писали все три спамных заявки: indexsubmit.live, siteindex.pro
if (preg_match('~\b[a-z0-9][a-z0-9-]{1,}\.(ru|com|net|org|pro|live|site|xyz|info|online|shop|top|club|biz)\b~i', $text)) {
    $why[] = 'адрес сайта в тексте';
}
// Сайт русский, родители пишут по-русски. Заявка без единой кириллической
// буквы — почти наверняка робот. Короткие имена вроде «Olga» не трогаем.
if (mb_strlen(trim($text), 'UTF-8') >= 12 && !preg_match('~\p{Cyrillic}~u', $text)) {
    $why[] = 'ни одной русской буквы';
}

if ($why) {
    if (!is_dir($DATA_DIR)) { @mkdir($DATA_DIR, 0750, true); }
    $sf = $DATA_DIR . '/spam.csv';
    $needHead = !is_file($sf) || filesize($sf) === 0;
    if ($fh = @fopen($sf, 'a')) {
        if ($needHead) {
            fputcsv($fh, ['дата', 'причина', 'имя', 'телефон', 'запрос', 'ip']);
        }
        fputcsv($fh, [date('Y-m-d H:i:s'), implode('; ', $why), $name, $phone, $about,
                      $_SERVER['REMOTE_ADDR'] ?? '']);
        fclose($fh);
    }
    echo json_encode(['ok' => true]);
    exit;
}

$suspect = false;   // хватает жёстких признаков, мягкая пометка больше не нужна

// простая защита от ботов: слишком много заявок с одного адреса подряд
$ip = $_SERVER['REMOTE_ADDR'] ?? '';
if (!is_dir($DATA_DIR)) { @mkdir($DATA_DIR, 0750, true); }
$throttle = $DATA_DIR . '/throttle.json';
$now = time();
$seen = is_file($throttle) ? json_decode((string)file_get_contents($throttle), true) : [];
if (!is_array($seen)) { $seen = []; }
$seen = array_filter($seen, function ($t) use ($now) { return $now - $t < 3600; });
if (isset($seen[$ip]) && $now - $seen[$ip] < 60) {
    http_response_code(429);
    echo json_encode(['ok' => false, 'error' => 'too_many']);
    exit;
}
$seen[$ip] = $now;
@file_put_contents($throttle, json_encode($seen), LOCK_EX);

// 1. Первичная запись — в файл
$row = [date('Y-m-d H:i:s'), $name, $phone, $messenger, $age, $about, $ip];
$csv = $DATA_DIR . '/leads.csv';
// Размер проверяем ДО открытия: в режиме дописывания ftell() возвращает 0,
// пока не произошла первая запись, и заголовок попадал в файл повторно.
$needHeader = !is_file($csv) || filesize($csv) === 0;
$fh = @fopen($csv, 'a');
$saved = false;
if ($fh) {
    if (flock($fh, LOCK_EX)) {
        if ($needHeader) {
            fputcsv($fh, ['дата', 'имя', 'телефон', 'связь', 'возраст', 'запрос', 'ip']);
        }
        fputcsv($fh, $row);
        fflush($fh);
        flock($fh, LOCK_UN);
        $saved = true;
    }
    fclose($fh);
}

// 2. Письмо
$body = "Имя: $name\nТелефон: $phone\nСвязь: $messenger\nВозраст ребёнка: $age\n\nЗапрос:\n$about\n\nДата: {$row[0]}\n";
if ($TO_EMAIL !== '' && strpos($TO_EMAIL, 'example.ru') === false) {
    $mark = $suspect ? '[похоже на спам] ' : '';
    $subject = '=?UTF-8?B?' . base64_encode($mark . 'Заявка с сайта: ' . $name) . '?=';
    $headers = "From: Малышев Спорт <$FROM>\r\nContent-Type: text/plain; charset=UTF-8\r\nReply-To: $FROM\r\n";
    @mail($TO_EMAIL, $subject, $body, $headers);
}

// 3. Уведомление в Telegram — строго после записи на хостинге.
// Ошибку и задержку глушим: родитель не должен ждать ответа мессенджера.
if ($saved && $TG_TOKEN !== '' && $TG_CHAT !== '') {
    $text = $TG_FULL
        ? ($suspect ? "[похоже на спам] " : "") . "Заявка с сайта\n\n" . $body
        : "Заявка с сайта, {$row[0]}. Данные — в почте и в data/leads.csv.";
    $ch = curl_init('https://api.telegram.org/bot' . $TG_TOKEN . '/sendMessage');
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => http_build_query(['chat_id' => $TG_CHAT, 'text' => $text]),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 4,
        CURLOPT_CONNECTTIMEOUT => 3,
    ]);
    @curl_exec($ch);
    curl_close($ch);
}

echo json_encode(['ok' => $saved]);
