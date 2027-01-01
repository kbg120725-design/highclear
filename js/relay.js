// 중계 서버: 두 기기의 통신망이 직접 연결을 막을 때(LTE <-> 와이파이 등) 대신 전달해 줍니다.
// Metered > Credentials > Get credential > Show API Key 에서 복사한 키를 아래 따옴표 안에 붙여 넣으세요. 비워 두면 직접 연결만 씁니다.
const API_KEY = 'b19aa892336b8a86fbee0e4ad97a24a2b049';
export const RELAY_URL = API_KEY && 'https://highclear.metered.live/api/v1/turn/credentials?apiKey=' + API_KEY.trim();
