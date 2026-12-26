Training ledger | 退房时间变更记录

This is an invented desk exercise with no guest names or contact details. Booking labels deliberately repeat at different properties and on different departure dates. Local timestamps have minute precision and a fixed offset. Rows are out of order on purpose. The journal covers the three bookings for the full interval indicated below.

Booking rows give booking label, property and departure date. The event rows give ID, booking label, property, departure date, local recording timestamp, status and proposed time. A revocation has no proposed time.

DESK {"topic":"journal","through":"2027-03-01T10:15+09:00","bookings":[["B7","ALDER","2027-03-01"],["B7","BIRCH","2027-03-01"],["B7","ALDER","2027-02-28"]],"events":[["E5","B7","ALDER","2027-03-01","2027-03-01T09:30+09:00","revoked",null],["E2","B7","ALDER","2027-03-01","2027-02-28T23:55+09:00","requested","13:00"],["E4","B7","ALDER","2027-03-01","2027-03-01T09:25+09:00","declined","13:00"],["E1","B7","ALDER","2027-02-28","2027-02-28T08:03+09:00","approved","13:00"],["E3","B7","ALDER","2027-03-01","2027-03-01T09:20+09:00","approved","12:30"],["E6","B7","BIRCH","2027-03-01","2027-03-01T09:18+09:00","approved","13:00"]]}
