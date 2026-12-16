/**
 * Formats found leaking before the first release, by area. `<<…>>` marks text
 * that must disappear with rules alone, so a lucky model hit cannot hide a
 * missing rule. `clean` inputs must come back unchanged.
 */
export const coverage: Record<string, string[]> = {
  labels: [
    "First name: <<Jan>>\nLast name: <<Wrzesniewski>>",
    "Phone number: <<2025550183>>",
    "Passport number: <<AB3954123>>",
    "Card number: <<4000 0000 0000 0000>>",
    "Account number: <<0173382476>>",
    "Zip code: <<02114>>",
    "Driver's license: <<D1234567>>",
    "Patient ID: <<539104>>",
    "Employee ID: <<E88412>>",
    "Birth date: <<1986-08-03>>",
    "Born: <<3 August 1986>>",
    "Mother's maiden name: <<Wrzesniewska>>",
    "SSN: <<123 45 6789>>",
    "- **Phone:** <<601234567>>\n- **DOB:** <<1986-08-03>>",
    "`phone`: <<601234567>>",
    "*Phone*: <<601234567>>",
    "name: <<Anna Wrzesniewska>>\ncity: <<Nowy Sącz>>\nstreet: <<Długa 12>>\ncompany: <<Wrzos i Synowie>>",
  ],
  printedObjects: [
    "User(name=<<Anna Wrzesniewska>>, dob=<<1986-08-03>>, phone=<<601234567>>)",
    "&{ID:42 Name:<<Anna Wrzesniewska>> Phone:<<601234567>> City:<<Nowy Sącz>>}",
    'User { name: "<<Anna Wrzesniewska>>", phone: Some("<<601234567>>"), dob: Some("<<1986-08-03>>") }',
    "User(first_name='<<Anna>>', dob=datetime.date(<<1986, 8, 3>>), phone='<<601234567>>')",
    "Array\n(\n    [name] => <<Anna Wrzesniewska>>\n    [dob] => <<1986-08-03>>\n    [city] => <<Nowy Sącz>>\n)",
    'array(2) {\n  ["phone"]=>\n  string(9) "<<601234567>>"\n  ["dob"]=>\n  string(10) "<<1986-08-03>>"\n}',
    '%User{name: "<<Anna Wrzesniewska>>", dob: ~D[<<1986-08-03>>]}',
    "#<struct User dob=#<Date: <<1986-08-03>> ((2446646j,0s,0n),+0s,2299161j)>>",
    '{"phone": Decimal("<<601234567>>"), "ssn": b\'<<219091234>>\', "zip": Integer(<<97205>>)}',
    "@{Name=<<Anna Wrzesniewska>>; Phone=<<601234567>>; City=<<Nowy Sącz>>}",
  ],
};

export const clean: Record<string, string[]> = {
  labels: [
    "Order ID: 42",
    "phone_type=mobile password_changed_at=2026-03-07T10:00:00Z phone_verified=1",
    '{"token_type":"Bearer","phone_country_count":4}',
  ],
};
