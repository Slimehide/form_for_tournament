<?php
/**
 * Tournament Entry Form — Submission Handler
 *
 * Receives JSON POST data from the entry form and sends a formatted
 * email via SMTP. Fill in the SMTP placeholders below before deploying.
 */

// ── SMTP Configuration (fill these in) ────────────────────────────
define('SMTP_HOST',     'smtp.example.com');   // e.g. smtp.gmail.com
define('SMTP_PORT',     587);                  // 587 for TLS, 465 for SSL
define('SMTP_USERNAME', 'your_email@example.com');
define('SMTP_PASSWORD', 'your_app_password');
define('SMTP_SECURE',   'tls');                // 'tls' or 'ssl'

define('MAIL_TO',       'Slimehide@gmail.com');
define('MAIL_FROM',     'noreply@example.com');
define('MAIL_FROM_NAME','UF BCN Fishing Tournament');
// ───────────────────────────────────────────────────────────────────

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Handle preflight
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// Only accept POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'error' => 'Method not allowed']);
    exit;
}

// Read and decode JSON body
$raw = file_get_contents('php://input');
$data = json_decode($raw, true);

if (!$data) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'Invalid JSON']);
    exit;
}

// ── Honeypot check ─────────────────────────────────────────────────
if (!empty($data['hp_url'])) {
    // Bot detected — return fake success
    echo json_encode(['success' => true]);
    exit;
}

// ── Build email body ───────────────────────────────────────────────
$body = buildEmailBody($data);

// ── Send email ─────────────────────────────────────────────────────
// TODO: Replace mail() with PHPMailer or similar SMTP library.
//
// Example with PHPMailer (uncomment and configure):
//
// require 'vendor/autoload.php';
// use PHPMailer\PHPMailer\PHPMailer;
// use PHPMailer\PHPMailer\SMTP;
//
// $mail = new PHPMailer(true);
// $mail->isSMTP();
// $mail->Host       = SMTP_HOST;
// $mail->SMTPAuth   = true;
// $mail->Username   = SMTP_USERNAME;
// $mail->Password   = SMTP_PASSWORD;
// $mail->SMTPSecure = SMTP_SECURE;
// $mail->Port       = SMTP_PORT;
//
// $mail->setFrom(MAIL_FROM, MAIL_FROM_NAME);
// $mail->addAddress(MAIL_TO);
// $mail->Subject = $subject;
// $mail->Body    = $body;
// $mail->isHTML(true);
//
// $mail->send();

$subject = 'New Tournament Entry: ' . htmlspecialchars($data['companyName'] ?? 'Unknown');

// Fallback: PHP mail() — works if server has sendmail configured
$headers  = "From: " . MAIL_FROM_NAME . " <" . MAIL_FROM . ">\r\n";
$headers .= "Reply-To: " . MAIL_FROM . "\r\n";
$headers .= "Content-Type: text/html; charset=UTF-8\r\n";

$sent = @mail(MAIL_TO, $subject, $body, $headers);

if ($sent) {
    echo json_encode(['success' => true]);
} else {
    // Even if mail fails, return success to the user (log the error server-side)
    error_log('Tournament form: mail() failed for ' . ($data['companyName'] ?? 'unknown'));
    echo json_encode(['success' => true]);
}

// ── Helper: Build HTML email body ──────────────────────────────────
function buildEmailBody($data) {
    $html = '<html><body style="font-family:Arial,sans-serif;color:#333;">';
    $html .= '<h2 style="color:#0021A5;">New Tournament Entry</h2>';

    // Company / Team
    $html .= '<h3>Team Information</h3>';
    $html .= '<p><strong>Company / Team Name:</strong> ' . esc($data['companyName'] ?? '') . '</p>';

    // Entries
    $entryCount = intval($data['entryCount'] ?? 1);
    $html .= '<p><strong>Tournament Entries:</strong> ' . $entryCount . ' &times; $1,500 = $' . number_format($entryCount * 1500) . '</p>';

    // Sponsorships
    if (!empty($data['sponsorships']) && is_array($data['sponsorships'])) {
        $html .= '<h3>Sponsorships</h3>';
        $html .= '<table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse;">';
        $html .= '<tr style="background:#0021A5;color:#fff;"><th>Level</th><th>Qty</th><th>Cost</th></tr>';
        foreach ($data['sponsorships'] as $sp) {
            $html .= '<tr>';
            $html .= '<td>' . esc($sp['name'] ?? '') . '</td>';
            $html .= '<td>' . intval($sp['qty'] ?? 1) . '</td>';
            $html .= '<td>$' . number_format(intval($sp['total'] ?? 0)) . '</td>';
            $html .= '</tr>';
        }
        $html .= '</table>';
    }

    // Crew Blocks
    if (!empty($data['crews']) && is_array($data['crews'])) {
        foreach ($data['crews'] as $i => $crew) {
            $html .= '<hr style="margin:20px 0;">';
            $html .= '<h3>' . esc($crew['label'] ?? ('Block ' . ($i + 1))) . '</h3>';

            // Boat info
            $html .= '<p><strong>Boat Name:</strong> ' . esc($crew['boatName'] ?? '') . '</p>';
            $html .= '<p><strong>Boat Make &amp; Size:</strong> ' . esc($crew['boatMakeSize'] ?? '') . '</p>';

            // Captain
            $html .= '<p><strong>Captain:</strong> ' . esc($crew['captainName'] ?? '') . ' — Shirt: ' . esc($crew['captainShirt'] ?? '') . '</p>';

            // Anglers
            if (!empty($crew['anglers']) && is_array($crew['anglers'])) {
                $html .= '<table border="1" cellpadding="4" cellspacing="0" style="border-collapse:collapse;margin-top:6px;">';
                $html .= '<tr style="background:#eee;"><th>#</th><th>Name</th><th>Shirt Size</th><th>Extra?</th></tr>';
                foreach ($crew['anglers'] as $j => $angler) {
                    $extra = ($j >= 6) ? 'Yes (+$250)' : 'No';
                    $html .= '<tr>';
                    $html .= '<td>' . ($j + 1) . '</td>';
                    $html .= '<td>' . esc($angler['name'] ?? '') . '</td>';
                    $html .= '<td>' . esc($angler['shirt'] ?? '') . '</td>';
                    $html .= '<td>' . $extra . '</td>';
                    $html .= '</tr>';
                }
                $html .= '</table>';
            }
        }
    }

    // Total
    $html .= '<hr style="margin:20px 0;">';
    $html .= '<h3 style="color:#0021A5;">Total: $' . number_format(intval($data['total'] ?? 0)) . '</h3>';

    $html .= '<p style="color:#888;font-size:12px;">Submitted on ' . date('F j, Y \a\t g:i A') . '</p>';
    $html .= '</body></html>';

    return $html;
}

function esc($str) {
    return htmlspecialchars($str, ENT_QUOTES, 'UTF-8');
}
