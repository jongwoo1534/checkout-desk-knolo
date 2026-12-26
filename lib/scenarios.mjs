export const scenario=(at,property='ALDER',departure='2027-03-01')=>({label:'B7',property,departure,at});
export const scenarios=[
 ['Night before',scenario('2027-02-28T23:56+09:00')],
 ['Other property',scenario('2027-03-01T09:19+09:00','BIRCH')],
 ['Approved',scenario('2027-03-01T09:20+09:00')],
 ['Further request refused',scenario('2027-03-01T09:25+09:00')],
 ['Revoked',scenario('2027-03-01T09:30+09:00')],
 ['Previous departure',scenario('2027-02-28T08:10+09:00','ALDER','2027-02-28')],
 ['Beyond journal coverage',scenario('2027-03-01T10:16+09:00')]
];
