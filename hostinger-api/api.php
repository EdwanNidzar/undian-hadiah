<?php
declare(strict_types=1);

// ============================================================================
// KONFIGURASI DATABASE MYSQL HOSTINGER (UBAH 3 BARIS DI BAWAH INI!)
// Lihat di hPanel Hostinger -> Databases -> Management
// ============================================================================
$DB_HOST = 'localhost';
$DB_NAME = 'u798574068_undian';
$DB_USER = 'u798574068_undian';
$DB_PASS = 'Rahasia123Banjarbaru01#';

// ============================================================================
// HEADERS CORS & JSON (jangan diubah)
// ============================================================================
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Accept');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

const CONFIG_ID = 'main';

function respond(array $data, int $status = 200): void {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function readJsonBody(): array {
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        respond(['ok' => false, 'error' => 'Invalid JSON body'], 400);
    }
    return $decoded;
}

function ensureTables(PDO $pdo): void {
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS `undian_config` (
          `id` VARCHAR(32) NOT NULL,
          `prizes` LONGTEXT NOT NULL,
          `active_prize_id` VARCHAR(128) NOT NULL DEFAULT '',
          `settings` LONGTEXT NOT NULL,
          `config_version` BIGINT NOT NULL DEFAULT 1,
          `participants_version` BIGINT NOT NULL DEFAULT 1,
          `winners_version` BIGINT NOT NULL DEFAULT 1,
          `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS `undian_participants` (
          `id` VARCHAR(128) NOT NULL,
          `nokedatangan` VARCHAR(64) NOT NULL,
          `nama` VARCHAR(255) NOT NULL,
          `nohp` VARCHAR(64) NOT NULL DEFAULT '',
          `status` VARCHAR(32) NOT NULL DEFAULT 'eligible',
          `won_prize_id` VARCHAR(128) NULL,
          `won_at` VARCHAR(64) NULL,
          `sort_order` INT NOT NULL DEFAULT 0,
          `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          INDEX `idx_undian_participants_order` (`sort_order`, `created_at`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS `undian_winners` (
          `id` VARCHAR(128) NOT NULL,
          `prize_id` VARCHAR(128) NOT NULL,
          `prize_name` VARCHAR(255) NOT NULL,
          `unit_index` INT NOT NULL DEFAULT 1,
          `participant_id` VARCHAR(128) NOT NULL,
          `nokedatangan` VARCHAR(64) NOT NULL,
          `nama` VARCHAR(255) NOT NULL,
          `nohp` VARCHAR(64) NOT NULL DEFAULT '',
          `won_at` VARCHAR(64) NOT NULL,
          `status` VARCHAR(32) NOT NULL DEFAULT 'valid',
          PRIMARY KEY (`id`),
          INDEX `idx_undian_winners_won_at` (`won_at`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    ");
}

function getVersionsRow(PDO $pdo): ?array {
    $stmt = $pdo->prepare('SELECT config_version, participants_version, winners_version FROM undian_config WHERE id = ? LIMIT 1');
    $stmt->execute([CONFIG_ID]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        return null;
    }
    return [
        'configVersion' => (int)$row['config_version'],
        'participantsVersion' => (int)$row['participants_version'],
        'winnersVersion' => (int)$row['winners_version'],
    ];
}

function ensureMainConfigRow(PDO $pdo): void {
    $stmt = $pdo->prepare("
        INSERT IGNORE INTO undian_config (id, prizes, active_prize_id, settings, config_version, participants_version, winners_version)
        VALUES (?, '[]', '', '{}', 1, 1, 1)
    ");
    $stmt->execute([CONFIG_ID]);
}

function bumpVersions(PDO $pdo, bool $config, bool $participants, bool $winners): array {
    ensureMainConfigRow($pdo);
    $sets = [];
    if ($config) {
        $sets[] = 'config_version = config_version + 1';
    }
    if ($participants) {
        $sets[] = 'participants_version = participants_version + 1';
    }
    if ($winners) {
        $sets[] = 'winners_version = winners_version + 1';
    }
    if (!empty($sets)) {
        $sql = 'UPDATE undian_config SET ' . implode(', ', $sets) . ' WHERE id = ?';
        $stmt = $pdo->prepare($sql);
        $stmt->execute([CONFIG_ID]);
    }
    return getVersionsRow($pdo) ?? [
        'configVersion' => 1,
        'participantsVersion' => 1,
        'winnersVersion' => 1,
    ];
}

function fetchParticipantsList(PDO $pdo): array {
    $stmt = $pdo->query("
        SELECT id, nokedatangan, nama, nohp, status, won_prize_id, won_at
        FROM undian_participants
        ORDER BY sort_order ASC, created_at ASC
    ");
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
    $out = [];
    foreach ($rows as $row) {
        $item = [
            'id' => (string)$row['id'],
            'nokedatangan' => (string)$row['nokedatangan'],
            'nama' => (string)$row['nama'],
            'nohp' => (string)($row['nohp'] ?? ''),
            'status' => (string)$row['status'],
        ];
        if (!empty($row['won_prize_id'])) {
            $item['wonPrizeId'] = (string)$row['won_prize_id'];
        }
        if (!empty($row['won_at'])) {
            $item['wonAt'] = (string)$row['won_at'];
        }
        $out[] = $item;
    }
    return $out;
}

function fetchWinnersList(PDO $pdo): array {
    $stmt = $pdo->query("
        SELECT id, prize_id, prize_name, unit_index, participant_id, nokedatangan, nama, nohp, won_at, status
        FROM undian_winners
        ORDER BY won_at ASC
    ");
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
    $out = [];
    foreach ($rows as $row) {
        $out[] = [
            'id' => (string)$row['id'],
            'prizeId' => (string)$row['prize_id'],
            'prizeName' => (string)$row['prize_name'],
            'unitIndex' => (int)$row['unit_index'],
            'participantId' => (string)$row['participant_id'],
            'nokedatangan' => (string)$row['nokedatangan'],
            'nama' => (string)$row['nama'],
            'nohp' => (string)($row['nohp'] ?? ''),
            'wonAt' => (string)$row['won_at'],
            'status' => (string)$row['status'],
        ];
    }
    return $out;
}

function insertParticipantsBatch(PDO $pdo, array $participants, int $startOrder = 0): void {
    if (empty($participants)) {
        return;
    }
    $stmt = $pdo->prepare("
        INSERT INTO undian_participants
          (id, nokedatangan, nama, nohp, status, won_prize_id, won_at, sort_order)
        VALUES
          (?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          nokedatangan = VALUES(nokedatangan),
          nama = VALUES(nama),
          nohp = VALUES(nohp),
          status = VALUES(status),
          won_prize_id = VALUES(won_prize_id),
          won_at = VALUES(won_at),
          sort_order = VALUES(sort_order)
    ");

    foreach ($participants as $idx => $p) {
        if (!is_array($p) || empty($p['id'])) {
            continue;
        }
        $stmt->execute([
            (string)$p['id'],
            (string)($p['nokedatangan'] ?? ''),
            (string)($p['nama'] ?? ''),
            (string)($p['nohp'] ?? ''),
            (string)($p['status'] ?? 'eligible'),
            isset($p['wonPrizeId']) && $p['wonPrizeId'] !== '' ? (string)$p['wonPrizeId'] : null,
            isset($p['wonAt']) && $p['wonAt'] !== '' ? (string)$p['wonAt'] : null,
            $startOrder + (int)$idx,
        ]);
    }
}

function insertWinnersBatch(PDO $pdo, array $winners): void {
    if (empty($winners)) {
        return;
    }
    $stmt = $pdo->prepare("
        INSERT INTO undian_winners
          (id, prize_id, prize_name, unit_index, participant_id, nokedatangan, nama, nohp, won_at, status)
        VALUES
          (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          prize_id = VALUES(prize_id),
          prize_name = VALUES(prize_name),
          unit_index = VALUES(unit_index),
          participant_id = VALUES(participant_id),
          nokedatangan = VALUES(nokedatangan),
          nama = VALUES(nama),
          nohp = VALUES(nohp),
          won_at = VALUES(won_at),
          status = VALUES(status)
    ");

    foreach ($winners as $w) {
        if (!is_array($w) || empty($w['id'])) {
            continue;
        }
        $stmt->execute([
            (string)$w['id'],
            (string)($w['prizeId'] ?? ''),
            (string)($w['prizeName'] ?? ''),
            (int)($w['unitIndex'] ?? 1),
            (string)($w['participantId'] ?? ''),
            (string)($w['nokedatangan'] ?? ''),
            (string)($w['nama'] ?? ''),
            (string)($w['nohp'] ?? ''),
            (string)($w['wonAt'] ?? date('c')),
            (string)($w['status'] ?? 'valid'),
        ]);
    }
}

$action = isset($_GET['action']) ? trim((string)$_GET['action']) : 'ping';

if ($action === 'ping') {
    respond([
        'ok' => true,
        'time' => date('c'),
    ]);
}

try {
    $dsn = sprintf('mysql:host=%s;dbname=%s;charset=utf8mb4', $DB_HOST, $DB_NAME);
    $pdo = new PDO($dsn, $DB_USER, $DB_PASS, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    ensureTables($pdo);
} catch (Throwable $e) {
    respond([
        'ok' => false,
        'error' => 'Koneksi database gagal. Cek $DB_NAME, $DB_USER, $DB_PASS di api.php.',
        'detail' => $e->getMessage(),
    ], 500);
}

try {
    switch ($action) {
        case 'versions': {
            $versions = getVersionsRow($pdo);
            if (!$versions) {
                respond([
                    'ok' => true,
                    'exists' => false,
                    'configVersion' => 0,
                    'participantsVersion' => 0,
                    'winnersVersion' => 0,
                ]);
            }
            respond(array_merge(['ok' => true, 'exists' => true], $versions));
        }

        case 'full': {
            $stmt = $pdo->prepare('SELECT prizes, active_prize_id, settings, config_version, participants_version, winners_version FROM undian_config WHERE id = ? LIMIT 1');
            $stmt->execute([CONFIG_ID]);
            $cfg = $stmt->fetch();
            if (!$cfg) {
                respond([
                    'ok' => true,
                    'exists' => false,
                    'configVersion' => 0,
                    'participantsVersion' => 0,
                    'winnersVersion' => 0,
                ]);
            }
            $prizes = json_decode((string)$cfg['prizes'], true);
            $settings = json_decode((string)$cfg['settings'], true);
            respond([
                'ok' => true,
                'exists' => true,
                'configVersion' => (int)$cfg['config_version'],
                'participantsVersion' => (int)$cfg['participants_version'],
                'winnersVersion' => (int)$cfg['winners_version'],
                'prizes' => is_array($prizes) ? $prizes : [],
                'activePrizeId' => (string)$cfg['active_prize_id'],
                'settings' => is_array($settings) ? $settings : new stdClass(),
                'participants' => fetchParticipantsList($pdo),
                'winners' => fetchWinnersList($pdo),
            ]);
        }

        case 'config': {
            $stmt = $pdo->prepare('SELECT prizes, active_prize_id, settings, config_version FROM undian_config WHERE id = ? LIMIT 1');
            $stmt->execute([CONFIG_ID]);
            $cfg = $stmt->fetch();
            if (!$cfg) {
                respond([
                    'ok' => true,
                    'exists' => false,
                    'configVersion' => 0,
                ]);
            }
            $prizes = json_decode((string)$cfg['prizes'], true);
            $settings = json_decode((string)$cfg['settings'], true);
            respond([
                'ok' => true,
                'exists' => true,
                'configVersion' => (int)$cfg['config_version'],
                'prizes' => is_array($prizes) ? $prizes : [],
                'activePrizeId' => (string)$cfg['active_prize_id'],
                'settings' => is_array($settings) ? $settings : new stdClass(),
            ]);
        }

        case 'participants': {
            $versions = getVersionsRow($pdo);
            respond([
                'ok' => true,
                'participantsVersion' => $versions['participantsVersion'] ?? 0,
                'participants' => fetchParticipantsList($pdo),
            ]);
        }

        case 'winners': {
            $versions = getVersionsRow($pdo);
            respond([
                'ok' => true,
                'winnersVersion' => $versions['winnersVersion'] ?? 0,
                'winners' => fetchWinnersList($pdo),
            ]);
        }

        case 'seed': {
            $body = readJsonBody();
            $pdo->beginTransaction();
            $existing = getVersionsRow($pdo);
            if ($existing) {
                $pdo->commit();
                respond(array_merge(['ok' => true, 'seeded' => false], $existing));
            }
            $prizesJson = json_encode(is_array($body['prizes'] ?? null) ? $body['prizes'] : [], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            $settingsJson = json_encode(is_array($body['settings'] ?? null) ? $body['settings'] : new stdClass(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            $activePrizeId = (string)($body['activePrizeId'] ?? '');

            $stmt = $pdo->prepare("
                INSERT INTO undian_config (id, prizes, active_prize_id, settings, config_version, participants_version, winners_version)
                VALUES (?, ?, ?, ?, 1, 1, 1)
            ");
            $stmt->execute([CONFIG_ID, $prizesJson, $activePrizeId, $settingsJson]);

            insertParticipantsBatch($pdo, is_array($body['participants'] ?? null) ? $body['participants'] : [], 0);
            insertWinnersBatch($pdo, is_array($body['winners'] ?? null) ? $body['winners'] : []);
            $pdo->commit();

            respond([
                'ok' => true,
                'seeded' => true,
                'configVersion' => 1,
                'participantsVersion' => 1,
                'winnersVersion' => 1,
            ]);
        }

        case 'save_config': {
            $body = readJsonBody();
            $prizesJson = json_encode(is_array($body['prizes'] ?? null) ? $body['prizes'] : [], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            $settingsJson = json_encode(is_array($body['settings'] ?? null) ? $body['settings'] : new stdClass(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            $activePrizeId = (string)($body['activePrizeId'] ?? '');

            $pdo->beginTransaction();
            $stmt = $pdo->prepare("
                INSERT INTO undian_config (id, prizes, active_prize_id, settings, config_version, participants_version, winners_version)
                VALUES (?, ?, ?, ?, 1, 1, 1)
                ON DUPLICATE KEY UPDATE
                  prizes = VALUES(prizes),
                  active_prize_id = VALUES(active_prize_id),
                  settings = VALUES(settings),
                  config_version = config_version + 1
            ");
            $stmt->execute([CONFIG_ID, $prizesJson, $activePrizeId, $settingsJson]);
            $versions = getVersionsRow($pdo);
            $pdo->commit();

            respond(array_merge(['ok' => true], $versions ?? []));
        }

        case 'append_participants': {
            $body = readJsonBody();
            $extra = is_array($body['participants'] ?? null) ? $body['participants'] : [];
            $startOrder = (int)($body['startOrder'] ?? 0);

            $pdo->beginTransaction();
            insertParticipantsBatch($pdo, $extra, $startOrder);
            $versions = bumpVersions($pdo, false, true, false);
            $pdo->commit();

            respond(array_merge(['ok' => true], $versions));
        }

        case 'replace_participants': {
            $body = readJsonBody();
            $next = is_array($body['participants'] ?? null) ? $body['participants'] : [];

            $pdo->beginTransaction();
            $pdo->exec('DELETE FROM undian_winners');
            $pdo->exec('DELETE FROM undian_participants');
            insertParticipantsBatch($pdo, $next, 0);
            $versions = bumpVersions($pdo, false, true, true);
            $pdo->commit();

            respond(array_merge(['ok' => true], $versions));
        }

        case 'update_participant_status': {
            $body = readJsonBody();
            $id = (string)($body['id'] ?? '');
            $status = (string)($body['status'] ?? 'eligible');
            $wonPrizeId = ($status === 'won' && !empty($body['wonPrizeId'])) ? (string)$body['wonPrizeId'] : null;
            $wonAt = ($status === 'won' && !empty($body['wonAt'])) ? (string)$body['wonAt'] : null;

            $pdo->beginTransaction();
            $stmt = $pdo->prepare('UPDATE undian_participants SET status = ?, won_prize_id = ?, won_at = ? WHERE id = ?');
            $stmt->execute([$status, $wonPrizeId, $wonAt, $id]);
            $versions = bumpVersions($pdo, false, true, false);
            $pdo->commit();

            respond(array_merge(['ok' => true], $versions));
        }

        case 'delete_participant': {
            $body = readJsonBody();
            $id = (string)($body['id'] ?? '');

            $pdo->beginTransaction();
            $stmt = $pdo->prepare('DELETE FROM undian_participants WHERE id = ?');
            $stmt->execute([$id]);
            $versions = bumpVersions($pdo, false, true, false);
            $pdo->commit();

            respond(array_merge(['ok' => true], $versions));
        }

        case 'record_winner': {
            $body = readJsonBody();
            $participantId = (string)($body['participantId'] ?? '');
            $record = is_array($body['record'] ?? null) ? $body['record'] : [];

            $pdo->beginTransaction();
            $updPart = $pdo->prepare("UPDATE undian_participants SET status = 'won', won_prize_id = ?, won_at = ? WHERE id = ?");
            $updPart->execute([
                (string)($record['prizeId'] ?? ''),
                (string)($record['wonAt'] ?? date('c')),
                $participantId,
            ]);
            insertWinnersBatch($pdo, [$record]);
            $versions = bumpVersions($pdo, false, true, true);
            $pdo->commit();

            respond(array_merge(['ok' => true], $versions));
        }

        case 'redraw_winner': {
            $body = readJsonBody();
            $winnerId = (string)($body['winnerId'] ?? '');
            $participantId = (string)($body['participantId'] ?? '');
            $nextStatus = (string)($body['nextStatus'] ?? 'disqualified');

            $pdo->beginTransaction();
            $updWin = $pdo->prepare("UPDATE undian_winners SET status = 'redrawn' WHERE id = ?");
            $updWin->execute([$winnerId]);

            $updPart = $pdo->prepare('UPDATE undian_participants SET status = ?, won_prize_id = NULL, won_at = NULL WHERE id = ?');
            $updPart->execute([$nextStatus, $participantId]);

            $versions = bumpVersions($pdo, false, true, true);
            $pdo->commit();

            respond(array_merge(['ok' => true], $versions));
        }

        case 'rename_prize_winners': {
            $body = readJsonBody();
            $prizeId = (string)($body['prizeId'] ?? '');
            $prizeName = (string)($body['prizeName'] ?? '');

            $pdo->beginTransaction();
            $stmt = $pdo->prepare('UPDATE undian_winners SET prize_name = ? WHERE prize_id = ?');
            $stmt->execute([$prizeName, $prizeId]);
            $versions = bumpVersions($pdo, false, false, true);
            $pdo->commit();

            respond(array_merge(['ok' => true], $versions));
        }

        case 'reset_session': {
            $pdo->beginTransaction();
            $pdo->exec('DELETE FROM undian_winners');
            $pdo->exec("UPDATE undian_participants SET status = 'eligible', won_prize_id = NULL, won_at = NULL");
            $versions = bumpVersions($pdo, false, true, true);
            $pdo->commit();

            respond(array_merge(['ok' => true], $versions));
        }

        case 'reset_all': {
            $body = readJsonBody();
            $prizesJson = json_encode(is_array($body['prizes'] ?? null) ? $body['prizes'] : [], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            $settingsJson = json_encode(is_array($body['settings'] ?? null) ? $body['settings'] : new stdClass(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            $activePrizeId = (string)($body['activePrizeId'] ?? '');

            $pdo->beginTransaction();
            $pdo->exec('DELETE FROM undian_winners');
            $pdo->exec('DELETE FROM undian_participants');
            $stmt = $pdo->prepare("
                INSERT INTO undian_config (id, prizes, active_prize_id, settings, config_version, participants_version, winners_version)
                VALUES (?, ?, ?, ?, 1, 1, 1)
                ON DUPLICATE KEY UPDATE
                  prizes = VALUES(prizes),
                  active_prize_id = VALUES(active_prize_id),
                  settings = VALUES(settings),
                  config_version = config_version + 1,
                  participants_version = participants_version + 1,
                  winners_version = winners_version + 1
            ");
            $stmt->execute([CONFIG_ID, $prizesJson, $activePrizeId, $settingsJson]);
            insertParticipantsBatch($pdo, is_array($body['participants'] ?? null) ? $body['participants'] : [], 0);
            insertWinnersBatch($pdo, is_array($body['winners'] ?? null) ? $body['winners'] : []);
            $versions = getVersionsRow($pdo);
            $pdo->commit();

            respond(array_merge(['ok' => true], $versions ?? []));
        }

        default:
            respond(['ok' => false, 'error' => 'Unknown action: ' . $action], 400);
    }
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    respond([
        'ok' => false,
        'error' => 'Database error',
        'detail' => $e->getMessage(),
    ], 500);
}
