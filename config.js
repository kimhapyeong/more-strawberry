/* 모어 생딸기 주문 앱 설정
 *
 * apiUrl : 구글 시트에 붙인 Apps Script 웹앱 주소(.../exec)
 *          이 값이 있으면 손님용·사장님용 모두 이 주소를 먼저 씁니다.
 *          예전에 공유된 ?api= 주소나 폰에 남은 저장 주소는 이 주소로 덮어씁니다.
 *          비워 두면 사장님 관리 앱에서 입력한 주소나 손님 링크의 ?api= 값을 씁니다.
 *          Apps Script 배포를 마치면 이 값만 바꿔도 손님용·사장님용에 함께 적용됩니다.
 */
window.MORE_CONFIG = {
  apiUrl: "https://script.google.com/macros/s/AKfycbwsZugTP6lSJCjWTU812bUOc5MWKIGHswzEbf1Q7rd1PRQpJzblq-pHSoZqsS7KdWc9/exec"
};
