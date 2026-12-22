<?php
/**
 * The collector: takes in page views, events, session replays and heatmap clicks from the tracker (t.js, recorder.js).
 * Two doors lead here, and the tracker uses whichever answers:
 *   c.php                         light: loads only WordPress's database part, not the theme or the plugins
 *   /wp-json/cbv/v1/c             the same through WordPress, for hosts that do not allow PHP files in the plugins folder to be opened
 * ?a=send = page view or event,  ?a=record = replay pieces and heatmap clicks.
 * Requests are sent as plain text, so a browser on one of your other sites needs no extra permission round.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

/** Returns [answer, http status]. */
function cbv_collect( $act ) {
	global $wpdb;
	if ( 'POST' !== ( $_SERVER['REQUEST_METHOD'] ?? '' ) || ! in_array( $act, array( 'send', 'record' ), true ) ) return array( array( 'ok' => 0 ), 404 );
	$raw = file_get_contents( 'php://input', false, null, 0, 'record' === $act ? 1600000 : 20000 );
	$b   = json_decode( (string) $raw, true );
	$pl  = is_array( $b ) && is_array( $b['payload'] ?? null ) ? $b['payload'] : null;
	$sites = cbv_sites_base();
	$site = '';
	if ( $pl ) foreach ( $sites as $k => $s ) if ( $s['id'] === (string) ( $pl['website'] ?? '' ) ) $site = (string) $k;
	if ( '' === $site ) return array( array( 'ok' => 0 ), 400 );
	// only your own pages may report: the page's address must be the site it claims to be
	$o  = (string) ( $_SERVER['HTTP_ORIGIN'] ?? '' ) ?: (string) ( $_SERVER['HTTP_REFERER'] ?? '' );
	if ( cbv_bare( parse_url( $o, PHP_URL_HOST ) ) !== cbv_bare( $sites[ $site ]['host'] ) ) return array( array( 'ok' => 0 ), 403 );

	$opt = cbv_opts();
	$ua  = substr( (string) ( $_SERVER['HTTP_USER_AGENT'] ?? '' ), 0, 400 );
	$ip  = cbv_ip_real();
	// crawlers that run a page's scripts are not visitors
	if ( '' === $ua || in_array( $ip, (array) $opt['skip_ips'], true ) || preg_match( '/bot|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|preview|facebookexternalhit|whatsapp|python|curl|wget|scrapy|httpclient|okhttp|axios|go-http|phantom|puppeteer|playwright|googleother|google-inspectiontool|google-read-aloud|google-safety|feedfetcher|mediapartners|apis-google|externalagent|externalhit|ia_archiver|semrush|ahrefs/i', $ua ) )
		return array( array( 'ok' => 1, 'skip' => 1 ), 200 );

	$secret = (string) get_option( 'cbv_own_secret' );
	if ( '' === $secret ) return array( array( 'ok' => 0 ), 503 );
	$was = $wpdb->suppress_errors( true );
	$r = 'record' === $act ? cbv_collect_record( $site, $b, $pl, $secret, $opt ) : cbv_collect_send( $site, $b, $pl, $secret, $opt, $ip, $ua );
	$wpdb->suppress_errors( $was );
	return $r;
}

function cbv_b64u( $s ) { return rtrim( strtr( base64_encode( $s ), '+/', '-_' ), '=' ); }
function cbv_uuid_of( $s ) { $h = md5( $s ); return substr( $h, 0, 8 ) . '-' . substr( $h, 8, 4 ) . '-5' . substr( $h, 13, 3 ) . '-a' . substr( $h, 17, 3 ) . '-' . substr( $h, 20, 12 ); }
/** The visit's key: given out with a page view, needed to add to that visit's recording. */
function cbv_key_make( $secret, $site, $visit ) { $p = cbv_b64u( json_encode( array( 'v' => $visit, 's' => $site, 't' => time() ) ) ); return $p . '.' . cbv_b64u( hash_hmac( 'sha256', $p, $secret, true ) ); }
function cbv_key_read( $secret, $key ) {
	$x = explode( '.', (string) $key );
	if ( 2 !== count( $x ) || ! hash_equals( cbv_b64u( hash_hmac( 'sha256', $x[0], $secret, true ) ), $x[1] ) ) return null;
	$p = json_decode( (string) base64_decode( strtr( $x[0], '-_', '+/' ) ), true );
	return is_array( $p ) && ( $p['t'] ?? 0 ) > time() - 86400 ? $p : null;
}

/* ---------- replay pieces + heatmap ---------- */
function cbv_collect_record( $site, $b, $pl, $secret, $opt ) {
	global $wpdb;
	$t  = cbv_own_t();
	$tk = cbv_key_read( $secret, $b['key'] ?? '' );
	if ( ! $tk || $tk['s'] !== $site || ! cbv_uuid( $tk['v'] ) ) return array( array( 'ok' => 0 ), 401 );
	$visit = $tk['v'];
	$now   = (int) round( microtime( true ) * 1000 );
	$ev    = is_array( $pl['events'] ?? null ) ? $pl['events'] : array();
	if ( ! $ev ) return array( array( 'ok' => 1 ), 200 );
	if ( 'heatmap' === ( $b['type'] ?? '' ) ) {
		if ( ! $opt['heat'] ) return array( array( 'ok' => 1 ), 200 );
		foreach ( array_slice( $ev, 0, 60 ) as $e ) {
			$kind = 'click' === ( $e['type'] ?? '' ) ? 1 : ( 'scroll' === ( $e['type'] ?? '' ) ? 2 : 0 );
			if ( ! $kind ) continue;
			$i = function ( $k ) use ( $e ) { return max( 0, min( 1000000, (int) ( $e[ $k ] ?? 0 ) ) ); };
			$wpdb->query( $wpdb->prepare( "INSERT INTO {$t['heat']} (site, visit, t, kind, path, x, y, px, py, pw, ph, vw, vh, pct) VALUES (%s,%s,%d,%d,%s,%d,%d,%d,%d,%d,%d,%d,%d,%d)",
				$site, $visit, (int) ( $e['timestamp'] ?? $now ), $kind, cbv_cut( (string) parse_url( (string) ( $e['url'] ?? '' ), PHP_URL_PATH ), 500 ), $i( 'x' ), $i( 'y' ), $i( 'pageX' ), $i( 'pageY' ), $i( 'pageW' ), $i( 'pageH' ), $i( 'viewportW' ), $i( 'viewportH' ), min( 100, $i( 'scrollPct' ) ) ) );
		}
		return array( array( 'ok' => 1 ), 200 );
	}
	// replay: one gzip block per piece, added to the visit's file (the player reads the blocks in order)
	if ( ! $opt['replay'] ) return array( array( 'ok' => 1 ), 200 );
	$row = $wpdb->get_row( $wpdb->prepare( "SELECT rp_t0, rp_bytes FROM {$t['sess']} WHERE visit = %s", $visit ), ARRAY_A );
	if ( ! $row ) return array( array( 'ok' => 0 ), 409 );
	if ( (int) $row['rp_bytes'] > 30 * 1024 * 1024 ) return array( array( 'ok' => 1, 'full' => 1 ), 200 );
	$t0 = PHP_INT_MAX; $t1 = 0;
	foreach ( $ev as $e ) { $ts = (int) ( $e['timestamp'] ?? 0 ); if ( $ts > 1e12 ) { $t0 = min( $t0, $ts ); $t1 = max( $t1, $ts ); } }
	if ( ! $t1 ) return array( array( 'ok' => 1 ), 200 );
	$dir = CBV_DATA . '/replays/' . $site . '/' . gmdate( 'Y-m', (int) ( $now / 1000 ) );
	if ( ! is_dir( $dir ) ) @mkdir( $dir, 0700, true );
	$gz = gzencode( json_encode( $ev, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE ) . "\n", 6 );
	if ( false === @file_put_contents( "$dir/$visit.jsonl.gz", $gz, FILE_APPEND | LOCK_EX ) ) return array( array( 'ok' => 0 ), 500 );
	$from = min( (int) $row['rp_t0'] ?: $t0, $t0 );
	$wpdb->query( $wpdb->prepare( "UPDATE {$t['sess']} SET rp_t0 = %d, rp_ms = GREATEST(rp_ms, %d), rp_bytes = rp_bytes + %d WHERE visit = %s", $from, max( 0, $t1 - $from ), strlen( $gz ), $visit ) );
	return array( array( 'ok' => 1 ), 200 );
}

/* ---------- page view / event ---------- */
function cbv_collect_send( $site, $b, $pl, $secret, $opt, $ip, $ua ) {
	global $wpdb;
	$t     = cbv_own_t();
	$now   = (int) round( microtime( true ) * 1000 );
	$vid   = cbv_vid( $pl['vid'] ?? '' );
	$sess  = cbv_uuid_of( $site . '|' . ( $vid ?: $ip . '|' . $ua . '|' . gmdate( 'Y-m' ) ) );
	$visit = cbv_uuid( $pl['visit'] ?? '' ) ?: cbv_uuid_of( $sess . '|' . floor( time() / 1800 ) );
	$name  = cbv_cut( preg_replace( '/[^\w .:\/-]/u', '', (string) ( $pl['name'] ?? '' ) ), 60 );
	$url   = (string) ( $pl['url'] ?? '/' );
	$up    = cbv_cut( (string) parse_url( $url, PHP_URL_PATH ) ?: '/', 500 );
	$uq    = cbv_cut( (string) parse_url( $url, PHP_URL_QUERY ), 500 );
	$ref   = (string) ( $pl['referrer'] ?? '' );
	$rd = ''; $rp = ''; $rq = '';
	if ( preg_match( '#^https?://#i', $ref ) ) {
		$rd = cbv_cut( cbv_bare( parse_url( $ref, PHP_URL_HOST ) ), 190 );
		$rp = cbv_cut( (string) parse_url( $ref, PHP_URL_PATH ), 500 );
		$rq = cbv_cut( (string) parse_url( $ref, PHP_URL_QUERY ), 500 );
	}
	$title = cbv_cut( (string) ( $pl['title'] ?? '' ), 300 );
	$data  = isset( $pl['data'] ) && is_array( $pl['data'] ) ? cbv_cut( json_encode( $pl['data'], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ), 2000 ) : '';
	$view  = '' === $name ? 1 : 0;
	list( $br, $os, $dv, $screen ) = cbv_device( $ua, (string) ( $pl['screen'] ?? '' ) );
	$lang  = cbv_cut( preg_replace( '/[^A-Za-z0-9-]/', '', (string) ( $pl['language'] ?? '' ) ), 12 );
	list( $cc, $rg, $ct ) = cbv_where( $ip );
	$ok = $wpdb->query( $wpdb->prepare( "INSERT INTO {$t['sess']} (visit, site, sess, vid, t0, t1, views, browser, os, device, screen, lang, cc, rg, ct, ip) VALUES (%s,%s,%s,%s,%d,%d,%d,%s,%s,%s,%s,%s,%s,%s,%s,%s)
		ON DUPLICATE KEY UPDATE t1 = VALUES(t1), views = views + VALUES(views)", $visit, $site, $sess, $vid, $now, $now, $view, $br, $os, $dv, $screen, $lang, $cc, $rg, $ct, $ip ) );
	$ok2 = $wpdb->query( $wpdb->prepare( "INSERT INTO {$t['hit']} (site, sess, visit, t, type, path, query, title, rd, rp, rq, name, data) VALUES (%s,%s,%s,%d,%d,%s,%s,%s,%s,%s,%s,%s,%s)",
		$site, $sess, $visit, $now, $view ? 1 : 2, $up, $uq, $title, $rd, $rp, $rq, $name, $data ) );
	if ( false === $ok || false === $ok2 ) return array( array( 'ok' => 0 ), 500 );
	return array( array( 'ok' => 1, 'key' => cbv_key_make( $secret, $site, $visit ), 'sessionId' => $sess, 'visitId' => $visit,
		'rec' => array( 'replay' => (int) $opt['replay'], 'heat' => (int) $opt['heat'], 'mask' => $opt['inputs'], 'block' => (string) $opt['block'] ) ), 200 );
}

/** Browser, system, device and screen, named the way the app knows them. */
function cbv_device( $ua, $screen = '' ) {
	$br = 'unknown';
	foreach ( array( 'gmail' => '/GoogleImageProxy/', 'edge-ios' => '/EdgiOS\//', 'edge-chromium' => '/Edg[A]?\//', 'samsung' => '/SamsungBrowser\//', 'opera' => '/OPR\/|Opera/', 'facebook' => '/FBAN|FBAV|FB_IAB/', 'instagram' => '/Instagram/',
		'crios' => '/CriOS\//', 'fxios' => '/FxiOS\//', 'duckduckgo' => '/DuckDuckGo\//', 'firefox' => '/Firefox\//', 'chromium-webview' => '/; wv\).*Chrome\//', 'chrome' => '/Chrome\//',
		'ios' => '/(iPhone|iPad|iPod).*Version\/[\d.]+.*Safari/', 'ios-webview' => '/(iPhone|iPad|iPod).*AppleWebKit/', 'safari' => '/Safari\//' ) as $k => $re ) if ( preg_match( $re, $ua ) ) { $br = $k; break; }
	$os = 'unknown';
	foreach ( array( 'iOS' => '/iPhone|iPad|iPod/', 'Android OS' => '/Android/', 'Windows 10' => '/Windows NT 10/', 'Windows' => '/Windows/', 'Chrome OS' => '/CrOS/', 'Mac OS' => '/Macintosh|Mac OS X/', 'Linux' => '/Linux/' ) as $k => $re ) if ( preg_match( $re, $ua ) ) { $os = $k; break; }
	$screen = preg_match( '/^\d{2,5}x\d{2,5}$/', $screen ) ? $screen : '';
	$sw = (int) $screen;
	if ( in_array( $os, array( 'Windows 10', 'Windows', 'Mac OS', 'Linux', 'Chrome OS' ), true ) ) $dv = ( 'Chrome OS' === $os || ( $sw && $sw < 1920 ) ) ? 'laptop' : 'desktop';
	elseif ( in_array( $os, array( 'iOS', 'Android OS' ), true ) ) $dv = ( $sw > 479 || preg_match( '/iPad|Tablet/', $ua ) ) ? 'tablet' : 'mobile';
	else $dv = $sw >= 1920 ? 'desktop' : ( $sw >= 1024 ? 'laptop' : ( $sw >= 767 ? 'tablet' : ( $sw ? 'mobile' : 'desktop' ) ) );
	return array( $br, $os, $dv, $screen );
}
