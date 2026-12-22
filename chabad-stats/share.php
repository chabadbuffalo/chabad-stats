<?php
/**
 * Sharing a replay: a link (yoursite/stats/r/<32 letters>) that plays that one recording for anyone who has it, no sign-in.
 * The page shows the site, the date and the pages seen, never the visitor's place, IP address, provider, device or label.
 *   option cbv_shares : token => { recs: [[site, visit]…], pub, t0, n, len, sites, pages: [[ms, text]…], made }
 *   POST cbv/v1/share    (signed in)  { recs:[{s,id}], t0, n, len, pages, want: 'peek'|'link' } → { token, url }
 *   POST cbv/v1/unshare  (signed in)  { token } → the link stops working
 *   GET  cbv/v1/shared?t=<token>      (public) the recording's events
 * A link lasts while its recording is kept; the daily clean-up drops the rest.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

function cbv_shares() { $a = get_option( 'cbv_shares', array() ); return is_array( $a ) ? $a : array(); }
function cbv_share_token( $s ) { $s = (string) $s; return preg_match( '/^[A-Za-z0-9]{32}$/', $s ) ? $s : ''; }
function cbv_share_url( $token ) { return CBV_URL . '/r/' . $token; }
/** The recording files of a share, oldest first. */
function cbv_share_files( $sh ) {
	$files = array();
	foreach ( (array) ( $sh['recs'] ?? array() ) as $r ) {
		$site = (string) ( $r[0] ?? '' ); $id = cbv_uuid( $r[1] ?? '' );
		if ( ! isset( cbv_sites_base()[ $site ] ) || ! $id ) continue;
		$f = (array) glob( CBV_DATA . "/replays/$site/*/$id.jsonl.gz" );
		sort( $f );
		$files = array_merge( $files, $f );
	}
	return $files;
}

add_action( 'rest_api_init', function () {
	$r = function ( $route, $method, $cb, $who = 'cbv_can' ) { register_rest_route( 'cbv/v1', $route, array( 'methods' => $method, 'callback' => $cb, 'permission_callback' => $who ) ); };
	$r( '/share', 'POST', 'cbv_r_share' );
	$r( '/unshare', 'POST', 'cbv_r_unshare' );
	$r( '/shared', 'GET', 'cbv_r_shared', '__return_true' );
} );

function cbv_r_share( WP_REST_Request $q ) {
	$b    = (array) $q->get_json_params();
	$want = (string) ( $b['want'] ?? 'peek' );
	$recs = array(); $sites = array();
	foreach ( array_slice( (array) ( $b['recs'] ?? array() ), 0, 12 ) as $r ) {
		$site = (string) ( $r['s'] ?? '' ); $id = cbv_uuid( $r['id'] ?? '' );
		if ( ! isset( cbv_sites_base()[ $site ] ) || ! $id ) continue;
		$recs[] = array( $site, $id );
		if ( ! in_array( $site, $sites, true ) ) $sites[] = $site;
	}
	if ( ! $recs || ! cbv_share_files( array( 'recs' => $recs ) ) ) return new WP_Error( 'none', 'This recording is no longer kept (recordings are kept ' . (int) cbv_opt( 'keep' ) . ' days).', array( 'status' => 404 ) );
	$all = cbv_shares(); $tok = '';
	foreach ( $all as $t => $sh ) if ( ( $sh['recs'] ?? null ) === $recs ) { $tok = (string) $t; break; }
	if ( 'peek' === $want && ! $tok ) return array( 'token' => '', 'url' => '' );
	if ( ! $tok ) {
		$pages = array();
		foreach ( array_slice( (array) ( $b['pages'] ?? array() ), 0, 80 ) as $p )
			if ( is_array( $p ) ) $pages[] = array( (int) ( $p[0] ?? 0 ), substr( sanitize_text_field( (string) ( $p[1] ?? '' ) ), 0, 200 ) );
		$tok = wp_generate_password( 32, false, false );
		$all[ $tok ] = array( 'recs' => $recs, 'pub' => 0, 'sites' => $sites, 't0' => (int) ( $b['t0'] ?? 0 ), 'n' => max( 1, (int) ( $b['n'] ?? 1 ) ), 'len' => max( 0, (int) ( $b['len'] ?? 0 ) ), 'pages' => $pages, 'made' => time() );
		if ( 'link' !== $want ) update_option( 'cbv_shares', $all, false );
	}
	if ( 'link' === $want ) {
		$all[ $tok ]['pub'] = 1; update_option( 'cbv_shares', $all, false );
		$nm = array(); foreach ( (array) $all[ $tok ]['sites'] as $k ) $nm[] = cbv_sites()[ $k ]['name'] ?? $k;
		cbv_track_add( 'r', $tok, 'Replay · ' . implode( ' → ', $nm ) . ( $all[ $tok ]['t0'] ? ' · ' . wp_date( 'j M, g:i a', (int) ( $all[ $tok ]['t0'] / 1000 ), new DateTimeZone( CBV_TZ ) ) : '' ), cbv_share_url( $tok ) );
	}
	return array( 'token' => $tok, 'url' => ! empty( $all[ $tok ]['pub'] ) ? cbv_share_url( $tok ) : '', 'opens' => ! empty( $all[ $tok ]['pub'] ) ? cbv_track_row( 'r', $tok ) : null );
}

function cbv_r_unshare( WP_REST_Request $q ) {
	$b   = (array) $q->get_json_params();
	$tok = cbv_share_token( $b['token'] ?? '' );
	$all = cbv_shares();
	if ( $tok && isset( $all[ $tok ] ) ) {
		unset( $all[ $tok ] );
		update_option( 'cbv_shares', $all, false );
		cbv_track_drop( 'r', $tok );
	}
	return array( 'ok' => 1 );
}

function cbv_r_shared( WP_REST_Request $q ) {
	$tok = cbv_share_token( $q['t'] );
	$all = cbv_shares();
	$sh  = $tok && isset( $all[ $tok ] ) ? $all[ $tok ] : null;
	if ( $sh && empty( $sh['pub'] ) ) $sh = null;
	$files = $sh ? cbv_share_files( $sh ) : array();
	if ( ! $files ) return new WP_Error( 'none', 'This recording is not shared any more.', array( 'status' => 404 ) );
	cbv_replay_send( $files );
}

/* links and videos whose recording has been cleaned up (30 days) go too; runs after the clean-up in store.php */
add_action( 'cbv_daily', function () {
	$all = cbv_shares(); $n = count( $all );
	foreach ( $all as $tok => $sh ) if ( ! cbv_share_files( $sh ) ) { cbv_track_drop( 'r', (string) $tok ); unset( $all[ $tok ] ); }
	if ( count( $all ) !== $n ) update_option( 'cbv_shares', $all, false );
}, 20 );

function cbv_share_page( $token ) {
	$all  = cbv_shares();
	$sh   = isset( $all[ $token ] ) ? $all[ $token ] : null;
	if ( $sh && empty( $sh['pub'] ) ) $sh = null;
	if ( $sh && ! cbv_share_files( $sh ) ) $sh = null;
	$u = cbv_asset( '' );
	if ( ! $sh ) status_header( 404 );
	if ( $sh ) cbv_track_hit( 'r', $token );
	$names = array();
	if ( $sh ) foreach ( (array) $sh['sites'] as $k ) $names[] = cbv_sites()[ $k ]['name'] ?? $k;
	$tz   = new DateTimeZone( CBV_TZ );
	$when = $sh && $sh['t0'] ? wp_date( 'j M Y, g:i a', (int) ( $sh['t0'] / 1000 ), $tz ) : '';
	$len  = $sh ? (int) round( $sh['len'] / 1000 ) : 0;
	$lens = $len >= 60 ? floor( $len / 60 ) . ' min ' . ( $len % 60 ) . ' s' : ( $len ? $len . ' s' : '' );
	$sub  = $sh ? implode( ' · ', array_filter( array( implode( ' → ', $names ), $when, $sh['n'] . ( 1 === (int) $sh['n'] ? ' page' : ' pages' ), $sh['n'] > 1 ? $lens : '' ) ) ) : '';
	$desc = $sh ? 'A recorded visit to ' . implode( ', ', $names ) . '.' : 'This recording is not shared any more.';
	$data = add_query_arg( 't', $token, cbv_rest( 'shared' ) );
	?><!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow"><title>Session replay · Chabad Stats</title>
<meta property="og:title" content="Session replay · Chabad Stats"><meta property="og:description" content="<?php echo esc_attr( $desc ); ?>">
<meta property="og:image" content="<?php echo esc_url( $u . 'icons/og-replay-v1.png' ); ?>"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:type" content="website"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#1f2023">
<link rel="icon" href="<?php echo esc_url( $u . 'icon.svg?v=3' ); ?>" type="image/svg+xml">
<?php if ( $sh ) : ?><link rel="stylesheet" href="https://unpkg.com/rrweb-player@2.1.7/dist/style.min.css"><?php endif; ?>
<style>
* { box-sizing: border-box; }
html, body { margin: 0; background: #141518; color: #e8eaed; font: 14px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
.wrap { max-width: 1320px; margin: 0 auto; padding: 12px 12px 18px; }
header { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
header img { width: 34px; height: 34px; flex: 0 0 auto; }
header div { min-width: 0; }
h1 { margin: 0; font-size: 16px; font-weight: 600; color: #fff; }
.sub { margin: 1px 0 0; font-size: 13px; color: #bdc1c6; }
.stage { width: 100%; min-height: 240px; display: flex; justify-content: center; }
.msg { align-self: center; color: #bdc1c6; text-align: center; padding: 60px 10px; font-size: 15px; }
.pages { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-top: 10px; font-size: 12px; color: #9aa0a6; }
.foot { margin: 14px 0 0; font-size: 12px; color: #80868b; }
.rr-player { box-shadow: none !important; background: #fff !important; border-radius: 6px; }
.rr-controller { background: #2a2b2e !important; color: #e8eaed; border-radius: 0 0 6px 6px !important; }
.rr-controller__btns button { color: #e8eaed; }
.rr-controller__btns button svg { fill: #e8eaed; }
.rr-controller__btns button.active { background: #2e6fd0 !important; color: #fff; }
.rr-timeline__time { color: #e8eaed !important; }
.rr-progress { background: #5f6368 !important; }
.rr-progress__step { background: #8ab4f8 !important; }
.rr-progress__handler { background: #f2b32c !important; }
.switch label:before { background: #5f6368 !important; }
.switch input[type=checkbox]:checked + label:before { background: #2e6fd0 !important; }
@media (max-width: 700px) { .wrap { padding: 10px 6px 14px; } }
</style></head><body>
<div class="wrap">
<header><img src="<?php echo esc_url( $u . 'icon.svg?v=3' ); ?>" alt=""><div><h1>Session replay</h1><?php if ( $sub ) : ?><p class="sub"><?php echo esc_html( $sub ); ?></p><?php endif; ?></div></header>
<?php if ( ! $sh ) : ?>
<div class="stage"><div class="msg">This recording is not shared any more.</div></div>
<?php else : ?>
<div class="stage" id="stage"><div class="msg">Loading the recording…</div></div>
<div class="pages"><?php foreach ( (array) $sh['pages'] as $p ) echo '<span>' . esc_html( wp_date( 'g:i:s a', (int) ( $p[0] / 1000 ), $tz ) . ' ' . $p[1] ) . '</span>'; ?></div>
<p class="foot">A recording of one visit, shared from Chabad Stats. <?php if ( 'show' !== cbv_opt( 'inputs' ) ) echo 'What the visitor typed is not shown.'; ?></p>
<script src="https://unpkg.com/rrweb-player@2.1.7/dist/rrweb-player.umd.min.cjs"></script>
<script>
(function () {
	var stage = document.getElementById('stage');
	function fail(t) { stage.innerHTML = ''; var d = document.createElement('div'); d.className = 'msg'; d.textContent = t; stage.appendChild(d); }
	/* the recorder splits a very large event into "cbs:part" pieces; put them back together */
	function unfrag(ev) {
		var parts = {}, out = [];
		ev.forEach(function (e) {
			if (e && e.type === 'cbs:part' && e.data) {
				var d = e.data, p = parts[d.id] = parts[d.id] || { n: 0, a: [] };
				if (p.a[d.index] == null) { p.a[d.index] = d.value; p.n++; }
				if (p.n === d.total) { try { out.push(JSON.parse(p.a.join(''))); } catch (x) {} delete parts[d.id]; }
			} else if (e) out.push(e);
		});
		out.sort(function (x, y) { return x.timestamp - y.timestamp; });
		return out;
	}
	fetch(<?php echo wp_json_encode( $data ); ?>, { cache: 'no-store', credentials: 'omit' }).then(function (r) {
		return r.json().then(function (j) { if (!r.ok) throw new Error(j && j.message || 'Error ' + r.status); return j; });
	}).then(function (j) {
		var ev = unfrag(j.events || []);
		if (ev.length < 2) return fail('This recording is empty.');
		var P = window.rrwebPlayer, Cls = P && (P.default || P.Player || P);
		if (typeof Cls !== 'function') return fail('The replay player could not load.');
		var meta = ev.filter(function (e) { return e.type === 4 && e.data && e.data.width; })[0], rw = meta ? meta.data.width : 1280, rh = meta ? meta.data.height : 800;
		function start() {
			var W = Math.min(stage.clientWidth || window.innerWidth - 12, 1280), maxH = Math.max(220, window.innerHeight - 190);
			var H = Math.min(maxH, Math.round(W * rh / rw));
			stage.innerHTML = '';
			new Cls({ target: stage, props: { events: ev, width: W, height: H, autoPlay: true, skipInactive: true, speedOption: [1, 2, 4, 8], showController: true, mouseTail: false, UNSAFE_replayCanvas: false } });
		}
		start();
	}).catch(function (e) { fail('Could not load the recording (' + (e.message || e) + ').'); });
})();
</script>
<?php endif; ?>
</div></body></html>
<?php
	exit;
}

add_action( 'rest_api_init', function () {
	register_rest_route( 'cbv/v1', '/logshare', array( 'methods' => 'POST', 'callback' => 'cbv_r_logshare', 'permission_callback' => 'cbv_can' ) );
	register_rest_route( 'cbv/v1', '/logunshare', array( 'methods' => 'POST', 'callback' => 'cbv_r_logunshare', 'permission_callback' => 'cbv_can' ) );
} );
function cbv_logshares() { $a = get_option( 'cbv_logshares', array() ); return is_array( $a ) ? $a : array(); }
function cbv_log_file( $tok ) { return CBV_DATA . '/shares/' . $tok . '.json'; }
function cbv_log_url( $tok ) { return CBV_URL . '/l/' . $tok; }
function cbv_log_txt( $s, $max = 200 ) { return is_scalar( $s ) ? mb_substr( sanitize_text_field( (string) $s ), 0, $max ) : ''; }
function cbv_log_link( $s ) { $s = is_scalar( $s ) ? (string) $s : ''; return preg_match( '#^https?://#i', $s ) ? substr( esc_url_raw( $s ), 0, 800 ) : ''; }

function cbv_r_logshare( WP_REST_Request $q ) {
	$b    = (array) $q->get_json_params();
	$want = (string) ( $b['want'] ?? 'peek' );
	$key  = substr( preg_replace( '/[^A-Za-z0-9_|.-]/', '', (string) ( $b['key'] ?? '' ) ), 0, 160 );
	if ( '' === $key ) return new WP_Error( 'bad', 'Bad request', array( 'status' => 400 ) );
	$all = cbv_logshares();
	foreach ( $all as $t => $sh ) if ( ( $sh['key'] ?? '' ) === $key && is_file( cbv_log_file( $t ) ) ) return array( 'token' => (string) $t, 'url' => cbv_log_url( $t ), 'opens' => cbv_track_row( 'v', (string) $t ) );
	if ( 'link' !== $want ) return array( 'token' => '', 'url' => '' );
	$in  = (array) ( $b['log'] ?? array() );
	$log = array( 'site' => cbv_log_txt( $in['site'] ?? '', 100 ), 'label' => cbv_log_txt( $in['label'] ?? '', 60 ), 'total' => (int) ( $in['total'] ?? 0 ), 'made' => time(), 'who' => array(), 'ses' => array() );
	foreach ( array_slice( (array) ( $in['who'] ?? array() ), 0, 14 ) as $w ) if ( is_array( $w ) && '' !== cbv_log_txt( $w[1] ?? '' ) ) $log['who'][] = array( cbv_log_txt( $w[0] ?? '', 40 ), cbv_log_txt( $w[1] ?? '', 300 ) );
	foreach ( array_slice( (array) ( $in['ses'] ?? array() ), 0, 300 ) as $s ) {
		if ( ! is_array( $s ) ) continue;
		$o = array( 'no' => (int) ( $s['no'] ?? 0 ), 't0' => (int) ( $s['t0'] ?? 0 ), 't1' => (int) ( $s['t1'] ?? 0 ), 'n' => (int) ( $s['n'] ?? 0 ), 'len' => cbv_log_txt( $s['len'] ?? '', 40 ),
			'src' => cbv_log_txt( $s['src'] ?? '', 120 ), 'ref' => cbv_log_link( $s['ref'] ?? '' ), 'place' => cbv_log_txt( $s['place'] ?? '', 160 ), 'cc' => preg_match( '/^[A-Za-z]{2}$/', (string) ( $s['cc'] ?? '' ) ) ? strtoupper( $s['cc'] ) : '',
			'sys' => cbv_log_txt( $s['sys'] ?? '', 200 ), 'ip' => cbv_log_txt( $s['ip'] ?? '', 200 ), 'st' => array() );
		foreach ( array_slice( (array) ( $s['st'] ?? array() ), 0, 500 ) as $p ) {
			if ( ! is_array( $p ) ) continue;
			$k = in_array( $p['k'] ?? '', array( 'ref', 'dl', 'ex', 'ev' ), true ) ? $p['k'] : '';
			$o['st'][] = array( 'k' => $k, 't' => (int) ( $p['t'] ?? 0 ), 'x' => cbv_log_txt( $p['x'] ?? '', 500 ), 'u' => cbv_log_link( $p['u'] ?? '' ), 'd' => cbv_log_txt( $p['d'] ?? '', 20 ), 'tt' => cbv_log_txt( $p['tt'] ?? '', 200 ) );
		}
		$log['ses'][] = $o;
	}
	if ( ! $log['ses'] ) return new WP_Error( 'bad', 'Nothing to share.', array( 'status' => 400 ) );
	if ( ! is_dir( CBV_DATA . '/shares' ) ) wp_mkdir_p( CBV_DATA . '/shares' );
	$tok = wp_generate_password( 32, false, false );
	if ( false === file_put_contents( cbv_log_file( $tok ), wp_json_encode( $log ), LOCK_EX ) ) return new WP_Error( 'io', 'The link could not be saved.', array( 'status' => 500 ) );
	@chmod( cbv_log_file( $tok ), 0600 );
	$all[ $tok ] = array( 'key' => $key, 'made' => time() );
	update_option( 'cbv_logshares', $all, false );
	$ns = count( $log['ses'] );
	cbv_track_add( 'v', $tok, 'Visitor log · ' . $log['site'] . ( $log['label'] ? ' · ' . $log['label'] : '' ) . ' · ' . ( 1 === $ns ? 'session #' . $log['ses'][0]['no'] . ', ' . wp_date( 'j M', (int) ( $log['ses'][0]['t0'] / 1000 ), new DateTimeZone( CBV_TZ ) ) : $ns . ' sessions' ), cbv_log_url( $tok ) );
	return array( 'token' => $tok, 'url' => cbv_log_url( $tok ), 'opens' => cbv_track_row( 'v', $tok ) );
}
function cbv_r_logunshare( WP_REST_Request $q ) {
	$b   = (array) $q->get_json_params();
	$tok = cbv_share_token( $b['token'] ?? '' );
	$all = cbv_logshares();
	if ( $tok && isset( $all[ $tok ] ) ) { @unlink( cbv_log_file( $tok ) ); unset( $all[ $tok ] ); update_option( 'cbv_logshares', $all, false ); cbv_track_drop( 'v', $tok ); }
	return array( 'ok' => 1 );
}

function cbv_log_page( $token ) {
	$log = isset( cbv_logshares()[ $token ] ) && is_file( cbv_log_file( $token ) ) ? json_decode( (string) file_get_contents( cbv_log_file( $token ) ), true ) : null;
	if ( ! is_array( $log ) || empty( $log['ses'] ) ) { $log = null; status_header( 404 ); } else cbv_track_hit( 'v', $token );
	$u  = cbv_asset( '' );
	$tz = new DateTimeZone( CBV_TZ );
	$d  = function ( $ms, $f ) use ( $tz ) { return wp_date( $f, (int) ( $ms / 1000 ), $tz ); };
	$flag = function ( $cc ) { return 2 === strlen( $cc ) ? mb_chr( 0x1F1E6 + ord( $cc[0] ) - 65 ) . mb_chr( 0x1F1E6 + ord( $cc[1] ) - 65 ) . ' ' : ''; };
	$a  = function ( $url, $text ) { return $url ? '<a href="' . esc_url( $url ) . '" target="_blank" rel="noopener noreferrer nofollow">' . esc_html( $text ) . '</a>' : esc_html( $text ); };
	$n   = $log ? count( $log['ses'] ) : 0;
	$sub = $log ? implode( ' · ', array_filter( array( $log['site'], $n . ( 1 === $n ? ' session' : ' sessions' ) . ( $log['total'] > $n ? ' of ' . (int) $log['total'] : '' ), 'as of ' . wp_date( 'j M Y, g:i a', (int) $log['made'], $tz ) ) ) ) : '';
	?><!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow"><title>Visitor log · Chabad Stats</title>
<meta property="og:title" content="Visitor log · Chabad Stats"><meta property="og:description" content="<?php echo esc_attr( $log ? 'One visitor’s log on ' . $log['site'] . '.' : 'This log is not shared any more.' ); ?>">
<meta property="og:image" content="<?php echo esc_url( $u . 'icons/og-log-v1.png' ); ?>"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:type" content="website"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#1b4580">
<link rel="icon" href="<?php echo esc_url( $u . 'icon.svg?v=3' ); ?>" type="image/svg+xml">
<style>
* { box-sizing: border-box; }
html, body { margin: 0; background: #e9eef5; color: #1d2733; font: 13px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
a { color: #1f5fbf; text-decoration: none; overflow-wrap: anywhere; } a:hover { text-decoration: underline; }
.wrap { max-width: 900px; margin: 0 auto; padding: 14px 12px 24px; }
header.top { display: flex; align-items: center; gap: 10px; margin-bottom: 12px; }
header.top img { width: 34px; height: 34px; flex: 0 0 auto; }
h1 { margin: 0; font-size: 18px; font-weight: 600; color: #1b4580; }
.sub { margin: 1px 0 0; color: #5f6b7a; }
.card { background: #fff; border-radius: 10px; box-shadow: 0 1px 2px rgba(22,48,92,.08); margin-bottom: 10px; padding: 10px 14px 12px; }
.card h2 { margin: 0 0 6px; font-size: 14px; font-weight: 700; color: #1b4580; }
.card h2 small { font-weight: 400; color: #5f6b7a; font-size: 12.5px; margin-left: 6px; }
dl { display: grid; grid-template-columns: max-content 1fr; gap: 2px 12px; margin: 0 0 8px; }
dt { color: #5f6b7a; } dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
ol { list-style: none; margin: 0 0 0 5px; padding: 0; border-left: 2px solid #d9e0e9; }
li { position: relative; padding: 1px 0 1px 14px; }
li::before { content: ""; position: absolute; left: -5px; top: 6px; width: 8px; height: 8px; border-radius: 50%; background: #fff; border: 2px solid #9aa7b8; }
li.ref { color: #1c7c3c; } li.ref::before { border-color: #1c7c3c; }
li.dl { color: #7a4a1e; } li.dl::before { border-color: #7a4a1e; }
li.ex { color: #6a3fb5; } li.ex::before { border-color: #6a3fb5; }
li.ev { color: #8a5300; } li.ev::before { border-color: #c58a00; }
.tm { display: inline-block; min-width: 74px; color: #5f6b7a; font-variant-numeric: tabular-nums; font-size: 11.5px; }
.dur { color: #5f6b7a; font-size: 11px; margin-left: 6px; }
.ttl { color: #5f6b7a; font-size: 11.5px; margin-left: 10px; }
.msg { text-align: center; color: #5f6b7a; padding: 60px 10px; font-size: 15px; }
.foot { margin: 12px 2px 0; font-size: 12px; color: #5f6b7a; }
@media (max-width: 600px) { .ttl { display: block; margin-left: 74px; } }
</style></head><body><div class="wrap">
<header class="top"><img src="<?php echo esc_url( $u . 'icon.svg?v=3' ); ?>" alt=""><div><h1>Visitor log<?php if ( $log && $log['label'] ) echo ' · ' . esc_html( $log['label'] ); ?></h1><?php if ( $sub ) : ?><p class="sub"><?php echo esc_html( $sub ); ?></p><?php endif; ?></div></header>
<?php if ( ! $log ) : ?>
<div class="card"><div class="msg">This log is not shared any more.</div></div>
<?php else : ?>
<?php if ( $log['who'] ) : ?><section class="card"><h2>Visitor</h2><dl><?php foreach ( $log['who'] as $w ) echo '<dt>' . esc_html( $w[0] ) . '</dt><dd>' . esc_html( $w[1] ) . '</dd>'; ?></dl></section><?php endif; ?>
<?php foreach ( $log['ses'] as $s ) : ?>
<section class="card"><h2>Session #<?php echo (int) $s['no']; ?><small><?php echo esc_html( $d( $s['t0'], 'j M Y, g:i:s a' ) . ' → ' . $d( $s['t1'], 'g:i:s a' ) ); ?></small></h2>
<dl><dt>Length</dt><dd><?php echo esc_html( ( $s['n'] > 1 && $s['len'] ? $s['len'] . ' · ' : '' ) . $s['n'] . ( 1 === (int) $s['n'] ? ' page' : ' pages' ) ); ?></dd>
<?php if ( $s['place'] ) : ?><dt>Location</dt><dd><?php echo esc_html( $flag( $s['cc'] ) . $s['place'] ); ?></dd><?php endif; ?>
<?php if ( $s['sys'] ) : ?><dt>System</dt><dd><?php echo esc_html( $s['sys'] ); ?></dd><?php endif; ?>
<?php if ( $s['ip'] ) : ?><dt>ISP / IP</dt><dd><?php echo esc_html( $s['ip'] ); ?></dd><?php endif; ?>
<?php if ( $s['src'] ) : ?><dt>Source</dt><dd><?php echo esc_html( $s['src'] ); ?></dd><?php endif; ?>
</dl>
<ol><?php foreach ( $s['st'] as $p ) {
	$pre = array( 'ref' => 'From: ', 'dl' => 'Download: ', 'ex' => 'Exit link: ', 'ev' => 'Event: ' )[ $p['k'] ] ?? '';
	echo '<li class="' . esc_attr( $p['k'] ) . '"><span class="tm">' . ( 'ref' === $p['k'] ? '' : esc_html( $d( $p['t'], 'g:i:s a' ) ) ) . '</span>' . esc_html( $pre ) . $a( $p['u'], $p['x'] ) . ( $p['d'] ? '<span class="dur">' . esc_html( $p['d'] ) . '</span>' : '' ) . ( $p['tt'] ? '<span class="ttl">' . esc_html( $p['tt'] ) . '</span>' : '' ) . '</li>';
} ?></ol></section>
<?php endforeach; ?>
<p class="foot">One visitor’s log, shared from Chabad Stats. This is a copy made when the link was created.</p>
<?php endif; ?>
</div></body></html>
<?php
	exit;
}

function cbv_track_row( $kind, $tok ) {
	global $wpdb;
	$t = cbv_more_t();
	$r = $wpdb->get_row( $wpdb->prepare( "SELECT l.id, COUNT(h.id) n, MAX(h.t) last FROM {$t['link']} l LEFT JOIN {$t['lhit']} h ON h.link = l.id WHERE l.kind = %s AND l.slug = %s GROUP BY l.id", $kind, $tok ), ARRAY_A );
	return $r ? array( 'id' => (int) $r['id'], 'n' => (int) $r['n'], 'last' => (int) $r['last'] ) : null;
}
function cbv_track_add( $kind, $tok, $name, $url ) {
	global $wpdb;
	if ( cbv_track_row( $kind, $tok ) ) return;
	$wpdb->insert( cbv_more_t()['link'], array( 'kind' => $kind, 'slug' => $tok, 'name' => mb_substr( $name, 0, 120 ), 'url' => $url, 'created' => time() ) );
}
function cbv_track_drop( $kind, $tok ) {
	global $wpdb;
	$t = cbv_more_t();
	$r = cbv_track_row( $kind, $tok );
	if ( $r ) { $wpdb->delete( $t['lhit'], array( 'link' => $r['id'] ) ); $wpdb->delete( $t['link'], array( 'id' => $r['id'] ) ); }
}

function cbv_track_hit( $kind, $tok ) {
	global $wpdb;
	if ( 'GET' !== ( $_SERVER['REQUEST_METHOD'] ?? 'GET' ) ) return;
	if ( in_array( $kind, array( 'r', 'v' ), true ) && ( cbv_can_wp() || cbv_session() || ( function_exists( 'cbm_session' ) && cbm_session() ) ) ) return;
	$ua = substr( (string) ( $_SERVER['HTTP_USER_AGENT'] ?? '' ), 0, 400 );
	$ip = cbv_ip_real();
	$mine = (array) cbv_opt( 'skip_ips' );
	if ( '' === $ua || in_array( $ip, $mine, true ) || preg_match( '/bot\b|crawl|spider|slurp|headless|lighthouse|facebookexternalhit|whatsapp|telegram|slack|discord|skype|preview|python|curl|wget|scrapy|go-http|okhttp|axios|monitor|uptime/i', $ua ) ) return;
	$row = cbv_track_row( $kind, $tok );
	if ( ! $row ) return;
	list( $br, $os, $dv ) = cbv_device( $ua );
	if ( 'unknown' === $os ) $dv = '';
	list( $cc, $rg, $ct ) = cbv_where( $ip );
	$rd = substr( preg_replace( '/^www\./', '', strtolower( (string) parse_url( (string) ( $_SERVER['HTTP_REFERER'] ?? '' ), PHP_URL_HOST ) ) ), 0, 190 );
	$wpdb->insert( cbv_more_t()['lhit'], array( 'link' => $row['id'], 't' => (int) round( microtime( true ) * 1000 ), 'ip' => $ip, 'cc' => $cc, 'rg' => $rg, 'ct' => $ct, 'browser' => $br, 'os' => $os, 'device' => $dv, 'rd' => $rd ) );
}
