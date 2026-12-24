/*
 * boosteron.kr/erp — 웹판 실행 설정 (실서버)
 *
 * - supabaseUrl / supabaseAnonKey 가 비어 있으면 "로컬 미리보기(메모리) 모드"로 동작합니다.
 * - 여기에는 공개용 publishable(anon) 키만 들어갑니다. service_role 키는 절대 넣지 않습니다.
 * - 모든 데이터는 로그인 후 erp_kv 에서만 내려받고, 공개 경로에 data/snapshot.js 를 올리지 않습니다.
 */
window.ERP_CONFIG = {
  supabaseUrl: "https://xittyrsqdfuafomavxry.supabase.co",
  supabaseAnonKey: "sb_publishable_5JKQheP0CQKsGYiBt6-juw_EeZQtatG",
  bucket: "erp-media"
};
