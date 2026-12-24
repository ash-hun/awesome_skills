# 캐시 교체 정책 실험 (평가용으로 만든 가상 데이터)

- 질문: 접근 간격을 예측하는 교체 정책이 LRU 보다 적중률을 높이는가
- 비교: `lru`, `predictive`. 워크로드 3개, seed 5개. 캐시 크기는 같음
- 주 지표는 적중률(`results/hit_rate.csv`)이고 실행 전에 정했다
- 지연 시간(`results/latency.csv`)은 결과를 본 뒤 추가로 쟀다. 이때 `predictive` 만 새 서버에서 실행했다
