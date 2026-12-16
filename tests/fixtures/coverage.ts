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
  tables: [
    " id |       name        |   phone   |    dob\n----+-------------------+-----------+------------\n 42 | <<Anna Wrzesniewska>> | <<601234567>> | <<1986-08-03>>\n(1 row)",
    "+----+-------------------+-----------+\n| id | name              | phone     |\n+----+-------------------+-----------+\n| 42 | <<Anna Wrzesniewska>> | <<601234567>> |\n+----+",
    "| id | Name | Phone |\n|---|:---|---|\n| 42 | <<Anna Wrzesniewska>> | <<601234567>> |",
    "*************************** 1. row ***************************\n   id: 42\n name: <<Anna Wrzesniewska>>\nphone: <<601234567>>",
    "id;name;phone\n42;<<Anna Wrzesniewska>>;<<601234567>>",
    "id|name|dob\n42|<<Anna Wrzesniewska>>|<<1986-08-03>>",
    "Here is the export:\n\nid,name,phone\n42,<<Anna Wrzesniewska>>,<<601234567>>",
    "COPY public.users (id, name, dob) FROM stdin;\n42\t<<Anna Wrzesniewska>>\t<<1986-08-03>>\n\\.",
    'id,name,phone,note\n42,<<Anna Wrzesniewska>>,<<601234567>>,"hello\nworld"\n43,<<Piotr Chrzanowski>>,<<601234568>>,x',
    "id,address,phone\n42,Salem,<<2025550136>>\n43,12 Elm St, Salem,<<2025550183>>",
    "        id  name                phone      dob\n        42  <<Anna Wrzesniewska>>   <<601234567>>  <<1986-08-03>>",
    '[["id","phone","dob"],[42,"<<601234567>>","<<1986-08-03>>"]]',
    '{"columns":["id","phone","dob"],"rows":[[42,"<<601234567>>","<<1986-08-03>>"]]}',
    "-[ RECORD 1 ]---\nid    | 42\nname  | <<Anna Wrzesniewska>>\nphone | <<601234567>>",
  ],
  sql: [
    'ERROR: duplicate key value violates unique constraint "idx_phone"\nDETAIL:  Key (phone)=(<<601234567>>) already exists.',
    "DETAIL:  Key (lower(last_name::text), dob)=(<<wrzesniewska>>, <<1986-08-03>>) already exists.",
    "Duplicate entry '<<601234567>>' for key 'users.phone'",
    "Duplicate entry '<<601234567>>' for key 'index_users_on_phone'",
    "DETAIL:  Failing row contains (42, <<601234567>>, <<1986-08-03>>, t).",
    "DETAIL:  parameters: $1 = '<<601234567>>', $2 = '<<1986-08-03>>'",
    "SELECT * FROM users WHERE phone IN ('<<601234567>>', '<<601234568>>')",
    "SELECT * FROM users WHERE last_name LIKE '<<Wrzesn>>%' AND dob BETWEEN '<<1986-08-03>>' AND '<<1986-08-09>>'",
    "INSERT INTO users VALUES (42, '<<601234567>>', '<<1986-08-03>>');",
  ],
};

export const clean: Record<string, string[]> = {
  labels: [
    "Order ID: 42",
    "phone_type=mobile password_changed_at=2026-03-07T10:00:00Z phone_verified=1",
    '{"token_type":"Bearer","phone_country_count":4}',
  ],
  tables: [
    "id,status,total\n42,paid,1000",
    '{"columns":["id","email","phone"]}',
    "INSERT INTO jobs VALUES (42, 'done', '2026-03-07', 1532);",
    'DETAIL:  Key (order_id)=(42) is not present in table "orders".',
    "SELECT * FROM orders WHERE state IN ('paid', 'open') AND total > 5",
  ],
};
