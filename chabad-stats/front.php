<?php
/**
 * The app at yoursite/stats. WordPress administrators (and editors, if switched on in Setup) use their WordPress sign-in;
 * if the Chabad Mail plugin is on the same site, its team login works here too.
 *   /stats/                      the app
 *   /stats/r/…  /stats/l/…       a shared replay / visitor log (public, only with the link)
 *   /stats/q/…  /stats/p/….gif   short links and pixels
 *   /stats/n/…                   a phone asking which notifications to show
 *   /stats/sw.js, /stats/manifest.webmanifest   the installable app
 */
if ( ! defined( 'ABSPATH' ) ) exit;

add_action( 'init', 'cbv_front', 1 );
function cbv_front() {
	$p = (string) parse_url( $_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH );
	$own = cbv_on_app_host();
	if ( $own ? ( wp_doing_cron() || ! cbv_app_host_gate( $p ) ) : ( $p !== CBV_PATH && 0 !== strpos( $p, CBV_PATH . '/' ) ) ) return;
	if ( ! defined( 'DONOTCACHEPAGE' ) ) define( 'DONOTCACHEPAGE', true );
	$q = rtrim( substr( $p, strlen( CBV_PATH ) ), '/' );
	if ( '/n/ep' === $q && 'POST' === ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) cbv_push_fetch( 'ep' );
	if ( preg_match( '#^/n/([A-Za-z0-9]{32})$#', $q, $m ) ) cbv_push_fetch( $m[1] );
	if ( '/manifest.webmanifest' === $q ) cbv_pwa_manifest();
	if ( '/sw.js' === $q ) cbv_pwa_sw();
	nocache_headers();
	header( 'Cache-Control: no-store, no-cache, must-revalidate, max-age=0, private' );
	header( 'X-Robots-Tag: noindex, nofollow' );
	if ( preg_match( '#^/([qp])/([A-Za-z0-9_-]{1,40})(?:\.gif)?$#', $q, $m ) ) cbv_link_open( 'q' === $m[1] ? 'l' : 'p', strtolower( $m[2] ) );
	header( 'X-Frame-Options: DENY' );
	header( 'Referrer-Policy: same-origin' );
	if ( preg_match( '#^/l/([A-Za-z0-9]{32})$#', $q, $m ) ) cbv_log_page( $m[1] );
	if ( preg_match( '#^/r/([A-Za-z0-9]{32})$#', $q, $m ) ) cbv_share_page( $m[1] );
	if ( $own ) cbv_app_host_page();
	$self = cbv_site_app() . '/';
	if ( '' !== $q ) { wp_safe_redirect( $self, 302 ); exit; }
	if ( $p === CBV_PATH ) { wp_safe_redirect( $self . ( empty( $_SERVER['QUERY_STRING'] ) ? '' : '?' . $_SERVER['QUERY_STRING'] ), 302 ); exit; } // the installed app needs the closing slash
	if ( cbv_can_wp() && cbv_app_live() ) cbv_handoff( get_current_user_id() );
	if ( cbv_can_wp() ) cbv_front_app( array( 'nonce' => wp_create_nonce( 'wp_rest' ), 'admin' => admin_url(), 'signout' => str_replace( '&amp;', '&', wp_logout_url( $self ) ) ) );

	$mail = function_exists( 'cbm_session' ) && function_exists( 'cbm_try_password' );
	if ( $mail && isset( $_GET['signout'] ) ) {
		if ( function_exists( 'cbm_set_cookie' ) ) cbm_set_cookie( '', 1 );
		setcookie( CBM_COOKIE, '', array( 'expires' => 1, 'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Lax' ) );
		cbv_front_login( '', '', $self );
		exit;
	}
	if ( $mail && cbv_app_live() && cbm_session() ) { $s = cbm_session(); cbv_handoff( $s['uid'], $s['uid'] ? '' : cbv_team_sig() ); }
	if ( $mail && ( $s = cbm_session() ) ) cbv_front_app( array( 'token' => $s['csrf'], 'signout' => $self . '?signout=1' ) );
	if ( is_user_logged_in() ) wp_die( 'Your account on this website cannot open Chabad Stats. Ask an administrator.', 'Chabad Stats', array( 'response' => 403 ) );
	if ( ! $mail ) { wp_safe_redirect( wp_login_url( $self ), 302 ); exit; }
	$err = '';
	if ( 'POST' === ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) {
		$r = cbm_try_password( (string) wp_unslash( $_POST['cbm_user'] ?? '' ), (string) wp_unslash( $_POST['cbm_pw'] ?? '' ) );
		if ( 'ok' === $r ) { wp_safe_redirect( $self, 303 ); exit; }
		$err = array(
			'bad'    => 'That username or password isn’t right. Please try again.',
			'wait'   => 'Too many wrong tries. Please wait 15 minutes and try again.',
			'locked' => 'Sign-in is paused for today after too many wrong passwords. WordPress admins can still sign in with WordPress.',
			'off'    => 'Password sign-in is turned off.',
		)[ $r ] ?? 'Sign-in failed.';
	}
	cbv_front_login( $err, sanitize_text_field( wp_unslash( $_POST['cbm_user'] ?? '' ) ), $self );
	exit;
}

function cbv_front_app( $extra ) {
	$u = cbv_asset( '' );
	?><!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow"><title>Chabad Stats</title>
<?php cbv_pwa_head(); ?>
<link rel="icon" href="<?php echo esc_url( $u . 'icon.svg?v=3' ); ?>" type="image/svg+xml">
<link rel="stylesheet" href="<?php echo esc_url( $u . 'app.css?ver=' . filemtime( CBV_DIR . '/app.css' ) ); ?>">
<style>html,body{margin:0;background:#e9eef5}@media (prefers-color-scheme:dark){html,body{background:#15181d}}</style>
</head><body class="cbv-front">
<?php  ?>
<style>
#cbv-splash{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center;background:#e9eef5;color:#1b4580;font:15px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;transition:opacity .25s}
#cbv-splash.out{opacity:0;pointer-events:none}
#cbv-splash img{width:56px;height:56px;border-radius:13px;box-shadow:0 6px 18px rgba(20,40,80,.18)}
#cbv-splash b{font-size:21px;font-weight:600;margin-top:14px;letter-spacing:-.2px}
#cbv-splash span{color:#5f6b7a;margin-top:4px}
#cbv-splash i{display:block;position:relative;width:150px;height:4px;border-radius:2px;background:#cfd9e8;margin-top:22px;overflow:hidden}
#cbv-splash i::after{content:"";position:absolute;top:0;bottom:0;left:-40%;width:40%;border-radius:2px;background:#2e6fd0;animation:cbv-splashk 1.1s ease-in-out infinite}
@keyframes cbv-splashk{to{left:100%}}
#cbv-splash small{position:absolute;left:0;right:0;bottom:calc(18px + env(safe-area-inset-bottom,0px));color:#5f6b7a;font-size:12px;opacity:.8}
@media (prefers-color-scheme:dark){#cbv-splash{background:#15181d;color:#e8eaed}#cbv-splash span,#cbv-splash small{color:#9aa0a6}#cbv-splash i{background:#2c3440}#cbv-splash i::after{background:#8ab4f8}}
</style>
<div id="cbv-splash" role="status"><img src="<?php echo esc_url( $u . 'icon.svg?v=3' ); ?>" alt=""><b>Chabad Stats</b><span>Gathering your visitors…</span><i></i><small><?php echo esc_html( get_bloginfo( 'name' ) ); ?></small></div>
<script>(function(){var s=document.getElementById('cbv-splash'),t0=Date.now();function done(){if(!s)return;var x=s;s=null;x.className='out';setTimeout(function(){x.remove();},300);}var iv=setInterval(function(){var h=document.querySelector('.cbv-head');if((h&&!/Loading/.test(h.textContent))||Date.now()-t0>10000){clearInterval(iv);done();}},80);})();</script>
<div id="cbv-app" class="cbv"><div class="cbv-loading">Loading visitors…</div></div>
<script>var CBV = <?php echo wp_json_encode( cbv_boot( $extra ) ); ?>;</script>
<script src="<?php echo esc_url( $u . 'settings.js?ver=' . filemtime( CBV_DIR . '/settings.js' ) ); ?>"></script>
<script src="<?php echo esc_url( $u . 'app.js?ver=' . filemtime( CBV_DIR . '/app.js' ) ); ?>"></script>
</body></html>
<?php
	exit;
}

function cbv_front_login( $err, $user = '', $self = '' ) {
	$u = cbv_asset( '' );
	?><!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>Sign in · Chabad Stats</title>
<meta property="og:title" content="Chabad Stats"><meta property="og:description" content="See who is visiting your websites, as it happens."><meta property="og:type" content="website"><meta property="og:site_name" content="Chabad Stats">
<meta property="og:image" content="<?php echo esc_url( $u . 'icons/og-v1.png' ); ?>"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<?php cbv_pwa_head(); ?>
<link rel="icon" href="<?php echo esc_url( $u . 'icon.svg?v=3' ); ?>" type="image/svg+xml">
<style>
:root { --maroon: #1b4580; --maroon-d: #163a6e; --orange: #2e6fd0; --ink: #241a1e; --mut: #6f6468; --line: #e6dfe1; }
* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; min-height: 100dvh; display: flex; align-items: center; justify-content: center; padding: 32px 16px;
  font: 16px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: var(--ink); background: #eef2f8;
  background-image: radial-gradient(900px 520px at 100% 0%, rgba(46,111,208,.16), transparent 65%), radial-gradient(900px 620px at 0% 100%, rgba(27,69,128,.14), transparent 65%); background-attachment: fixed; }
.card { width: 100%; max-width: 410px; background: #fff; border-radius: 22px; padding: 38px 36px 32px; text-align: center; position: relative; overflow: hidden;
  box-shadow: 0 1px 2px rgba(60,20,35,.06), 0 12px 40px -8px rgba(60,20,35,.18); }
.card::before { content: ""; position: absolute; inset: 0 0 auto 0; height: 5px; background: linear-gradient(90deg, var(--maroon), var(--orange)); }
h1 { margin: 0; font-size: 28px; color: var(--maroon); }
h1 img { width: 40px; height: 40px; vertical-align: -9px; margin-right: 8px; }
.sub { margin: 8px 0 26px; color: var(--mut); font-size: 15px; }
form { text-align: left; }
label { display: block; font-size: 14px; font-weight: 600; margin: 0 0 6px; }
input { display: block; width: 100%; height: 50px; padding: 0 16px; margin: 0 0 16px; font: inherit; font-size: 17px; background: #fbf9f8; border: 1.5px solid var(--line); border-radius: 12px; outline: 0; }
input:focus { border-color: var(--maroon); background: #fff; box-shadow: 0 0 0 4px rgba(27,69,128,.12); }
button { width: 100%; height: 50px; margin-top: 6px; border: 0; border-radius: 12px; background: var(--maroon); color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
.msg { margin: 0 0 18px; padding: 11px 14px; border-radius: 10px; font-size: 14px; text-align: left; background: #fdecee; color: #8c1d2b; }
.foot { margin: 22px 0 0; color: var(--mut); font-size: 13px; }
</style></head><body>
<main class="card">
	<h1><img src="<?php echo esc_url( $u . 'icon.svg?v=3' ); ?>" alt="">Chabad Stats</h1>
	<p class="sub">Sign in with your Chabad Mail username and password.</p>
	<?php if ( $err ) : ?><p class="msg" role="alert"><?php echo esc_html( $err ); ?></p><?php endif; ?>
	<form method="post" action="<?php echo esc_url( $self ?: cbv_site_app() . '/' ); ?>">
		<label for="u">Username</label>
		<input id="u" name="cbm_user" type="text" value="<?php echo esc_attr( $user ); ?>" autocomplete="username" autocapitalize="none" spellcheck="false" required<?php echo $user ? '' : ' autofocus'; ?>>
		<label for="p">Password</label>
		<input id="p" name="cbm_pw" type="password" autocomplete="current-password" required<?php echo $user ? ' autofocus' : ''; ?>>
		<button type="submit">Sign in</button>
	</form>
	<p class="foot">WordPress admin? <a href="<?php echo esc_url( wp_login_url( cbv_site_app() . '/' ) ); ?>">Sign in with WordPress</a>.</p>
</main></body></html>
<?php
}
