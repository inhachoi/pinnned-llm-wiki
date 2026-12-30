---
status: current
owner: be
sources: [be#43, be:src/main/resources/db/migration/V1__init.sql, be:src/main/resources/db/migration/V7__flatten_trip_to_region_pin.sql, be:src/main/resources/graphql/schema.graphqls, be:src/main/kotlin/udumeoli/tripphoto/trip/service, fe:src/shared/api/region-codes.ts, fe#207, fe#209, be#49, be#50, fe#221, be:docs/frontend-travel-depth-api.md]
verified: 2026-12-19
---

# 지역 코드 계약

한국의 `regionCode`는 FE의 이름↔코드 표(`fe:src/shared/api/region-codes.ts`)와 BE 지역 테이블이 **같은 문자열**로 맞춰져 있다는 약속이다. GeoJSON의 `properties.code`와는 다를 수 있다: 병합 시(11곳)와 광역시(8곳)는 첫 번째 구의 코드가 들어가므로(예: 37011 vs 37010) `properties.code`를 `regionCode`와 직접 비교하면 안 된다 (`fe:src/shared/lib/loadKoreaGeoJson.ts`). 지역 테이블은 마이그레이션이 시딩하는 정적 데이터이고 앱은 읽기만 한다.

## 형식 규칙

- `regionCode`는 **문자열**이다. 숫자로 바꾸지 않는다. 자릿수가 레벨마다 달라(2자리·5자리) 숫자 비교·정렬·패딩이 모두 어긋난다.
- 한국 기존 코드는 2·5자리를 유지한다. 해외 국가는 ISO alpha-2이며 향후 도시 코드는 국가 접두사를 쓴다. 최대 32자이고, 길이로 화면 depth를 판단하지 않는다 (be#50).
- 기준은 kostat 2018 경계다. 행정안전부 행정코드(예: 5자리 `11110`)는 테이블에 없다.
- 한국의 기존 기록용 지역은 168건: 2자리 8건, 5자리 160건.

| 레벨 | 자릿수 | 건수 | 규칙 | 예 |
| --- | --- | --- | --- | --- |
| `metro` | 2 | 8 | 특별시·광역시·세종. 시도 코드 그대로 | `11` 서울, `21` 부산, `29` 세종 |
| `city` | 5 | 78 | 시. 자치구가 있는 시 11곳은 시 단위로 합쳐 끝자리가 `0`인 코드 하나만 있다 | `32030` 강릉시, `37010` 포항시 |
| `county` | 5 | 82 | 군. 광역시에 속한 군도 5자리로 따로 있다 | `21310` 기장군, `26310` 울주군 |

- **도(道)는 코드가 없다.** 경기·강원 등 9개 도는 2자리로 기록할 수 없고 소속 시·군의 5자리로만 기록한다.
- **특별시·광역시의 자치구는 코드가 없다.** 서울 종로구는 `11`로만 기록한다.
- 합쳐진 시 11곳: 수원·성남·안양·안산·고양·용인·청주·천안·전주·포항·창원. 구 단위 코드(`37011` 등)는 없다.
- 한국의 5자리 코드는 모두 `0`으로 끝난다.

## 약속

- `createTrip`은 존재하고 기록 가능한 지역만 허용한다. 없는 코드와 집계용 KR 루트는 `REGION_NOT_FOUND`다. 해외 국가 기록은 `regionCode=JP`처럼 등록한다 (be#50).
- 핀(Trip)은 `(팟, regionCode)`마다 하나다. 같은 지역에 다시 올리면 새 핀이 아니라 그 핀의 내 기록이 교체된다. 동시에 올려도 핀은 하나로 모인다.
- BE는 기록된 `regionCode`를 **그대로** 돌려준다. `partyMapOverview.municipalities`에는 광역시 여행이 2자리(`"11"`)로 섞여 온다. FE는 자릿수로 분기하지 않고 코드 → 지역 이름 표로 바꿔 이름으로 칠한다 (`fe:src/widgets/travel-map-google/lib/mapFills.ts`).
- `partyMapOverview.country`는 선택 국가의 집계다. 국내 `provinces`는 기존 2자리 집계, 해외는 등록된 상위 지역을 사용한다 (be#50).
- `partyTripInRegion`은 없는 `regionCode`에도 에러 없이 `null`을 준다 (검증하지 않는다).

## 함정

- 세종은 코드가 둘이다: `29`(metro, 세종특별자치시)와 `29010`(city, 세종시). 같은 땅이라 지도는 `29` 하나만 쓴다(D-016, fe#209). 새 기록은 `29`로만 만들어지고, 기존 `29010` 기록은 BE 이전(be#49) 전까지 FE 표가 세종특별자치시로 보여 준다 (`REGION_NAME_BY_CODE["29010"]`).
- 고성군은 강원 `32400`과 경남 `38340` 두 곳이다. FE 지도가 지역을 이름으로만 식별하는 동안은 강원으로 고정된다 (`fe:src/shared/api/region-codes.ts` 주석).
- 광역시 소속 군(기장·달성·강화·옹진·울주)은 5자리가 따로 있어, 같은 광역시 안에서 `21`(부산)과 `21310`(기장군)이 별개 핀으로 공존할 수 있다.
- 한국 `provinces` 칸은 기록된 코드의 **앞 2자리**로 묶는다 (`32030` → `32`). 그래서 지역 테이블에 없는 도 코드(`31`~`39`)가 이 응답에만 나온다. 코드가 접두사 계층이라는 전제에 기대므로, 접두사가 시·도와 다른 코드를 시딩하면 집계가 깨진다.
- FE 매핑 표(`REGION_CODE_BY_NAME`)는 자동 생성 데이터다(생성 스크립트는 레포에 없다). 지역 테이블이 바뀌면 BE 마이그레이션과 FE 표를 같이 바꿔야 한다. 예외: 세종 `29010` 표시 매핑(D-016)은 be#49 이전 뒤 지운다.
- 스키마 주석은 "광역시·도 2자리"라고 적지만 테이블에 도 코드는 없다. `createTrip`에 `"32"`를 보내면 `REGION_NOT_FOUND`다.

## 지역명 언어 (be#43)

- `Accept-Language`가 `en`·`en-US`면 영어, `ko`·`ko-KR`·없음·미지원이면 한국어 지역명이 온다.
- `Query.regions`는 해당 국가의 기록 가능한 하위 지역 사전(`name`·`nameKo`·`nameEn`)이다. 여행 기록 목록은 아니다 (be#50). `name`만 요청 언어를 따르고 `nameKo`·`nameEn`은 고정이다. `Trip`·`VisitedRegion`·`MapCell`에 `regionName`이 추가됐다. 기존 `regionCode`·`TripKeyword` 값은 바뀌지 않는다.
- `MapCell`의 `KR`은 `대한민국` / `South Korea`다.
- 사용자가 쓴 팟 이름·닉네임·코멘트·피드백은 번역하지 않는다.
- 화면 언어를 바꾸는 FE는 매 요청 헤더에 언어를 넣고, 지역명은 GeoJSON 이름 대신 API의 `name`·`regionName`을 써야 한다 (`be:docs/api-localization.md`). FE 적용 여부는 확인 필요.
- 스키마 주석은 "regionCode는 GeoJSON `properties.code`와 같다"고 적지만 위 본문은 다르다고 적는다 ([Q25](../open-questions.md#q25)).

- 도(`31`~`39`)는 지역 테이블에 없어 영문명이 오지 않는다. 지도·리캡의 도 뱃지 영문 약칭은 FE 표(`formatProvinceBadgeName`)가 맡는다 (fe#207).

<a id="travel-depth-guide"></a>

## 국가 계층·기본 국가와 FE 연동 (be#50)

앨범 탐색 depth마다 아래 조회를 쓴다. 지도 줌 단계와는 별개다 ([FE 연동 가이드](https://github.com/mash-up-kr/udumeoli-spring/blob/main/docs/frontend-travel-depth-api.md)).

| 화면 | API | 전달값 |
| --- | --- | --- |
| 여행 국가 목록 | `partyVisitedCountries` | `partyId`; 기본 국가와 무관한 팟 전체 방문 국가. 신규 등록용 전 세계 국가 목록이 아니다 |
| 선택 국가의 여행 지역 목록 | `partyVisitedRegions` | `partyId`, 선택한 `countryCode` |
| 지역 상세 | `partyTripInRegion` | `partyId`, 카드에서 받은 `regionCode` 그대로. 국가를 적용하지 않는다 |
| 등록할 하위 지역 선택 | `regions` | `countryCode`; 기록 유무와 무관한 사전. 해외가 빈 배열이어도 국가 단위 등록은 된다 |

- `partyVisitedRegions`·`regions`·`partyTrips`·`partyMapOverview`·`partyTripStats`는 `countryCode`를 생략하거나 `null`이면 사용자 `defaultCountryCode`를 쓴다. 기존 사용자와 신규 가입자의 초기값은 `KR`이다 (be#50, schema.graphqls).
- 국가를 고른 뒤에는 `countryCode`를 반드시 명시하고 지도·통계에도 같은 국가를 보낸다. 기본 국가가 `KR`인 사용자가 일본 카드에서 생략하면 한국 지역이 조회된다 (be#50).
- 기본 국가는 `updateProfile(input: {nickname, defaultCountryCode})`로 바꾼다. `nickname`은 필수이고, `defaultCountryCode`를 생략하면 유지한다. 도시 코드는 거부한다. 바꿔도 기록·사진은 옮겨지지 않는다 (be#50, schema.graphqls).
- 세분화로 도시가 생겨도 기존 국가 단위 기록은 도시로 자동 이동하지 않고 국가 카드와 도시 카드가 함께 올 수 있다 (be#50 문서). 제품 결정이 아니라 BE 동작이며 [Q27](../open-questions.md#q27)은 열려 있다.
- 카드 사진·인원수·기록 상태·캐시·수정 예시는 위 FE 가이드를 따른다. FE는 `partyTrips`·`partyMapOverview`에 국내는 `KR`을 명시하고, 해외는 방문한 국가만 요청 한 번으로 묶어 받는다 (fe#221). 국가 세분화 뒤의 코드 체계는 제품 확정이 없다 (D-014).

## 확인 방법

```bash
# 시딩된 코드 전체와 레벨별 건수
gh api repos/mash-up-kr/udumeoli-spring/contents/src/main/resources/db/migration/V1__init.sql --jq .content \
  | base64 -d | grep "INSERT INTO region" \
  | sed -E "s/.*VALUES \('([0-9]+)', '([^']+)', '[^']+', '([a-z]+)'.*/\1 \2 \3/" \
  | awk '{print length($1), $3}' | sort | uniq -c
# 국가 계층 필드(defaultCountryCode, countryCode 인자, partyVisitedCountries)
gh api repos/mash-up-kr/udumeoli-spring/contents/src/main/resources/graphql/schema.graphqls --jq .content | base64 -d | grep -n "defaultCountryCode\|countryCode\|partyVisitedCountries"
# 스키마의 regionCode 설명
gh api repos/mash-up-kr/udumeoli-spring/contents/src/main/resources/graphql/schema.graphqls --jq .content | base64 -d | grep -n -i regionCode
```

- 지역명 사전·언어 선택: `be:src/main/kotlin/udumeoli/tripphoto/region/service/RegionNameService.kt`, `be:src/main/resources/db/migration/V10__complete_region_english_names.sql`(누락 영어명 11개 보충). `regions`는 로그인 토큰이 있어야 조회된다(없으면 `UNAUTHENTICATED`).
- 시딩·컬럼 타입·출처 주석: `be:src/main/resources/db/migration/V1__init.sql` (`region` 테이블, "region 시딩 (168건)")
- `(팟, 지역)` 유일키: `be:src/main/resources/db/migration/V7__flatten_trip_to_region_pin.sql`
- 존재 검증: `be:src/main/kotlin/udumeoli/tripphoto/trip/service/TripCommandService.kt` (`REGION_NOT_FOUND`), 읽기 전용 저장소: `be:.../region/repository/RegionRepository.kt`
- `null` 반환: `be:.../trip/service/TripQueryService.kt` (`partyTripInRegion`) / 앞 2자리 묶음: `be:.../trip/service/MapCellAggregation.kt`
- FE 대응표: `fe:src/shared/api/region-codes.ts`
- 운영 DB가 이 시딩과 같은지는 로그인 토큰으로 `createTrip`을 보내야 확인된다 (쓰기 요청). 읽기만으로는 `partyMapOverview` 응답의 코드 자릿수로 간접 확인한다.
