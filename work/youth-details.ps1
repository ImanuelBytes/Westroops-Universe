param([string]$Source)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip=[IO.Compression.ZipFile]::OpenRead($Source)
function Read-Part($path) {
    $reader=[IO.StreamReader]::new($zip.GetEntry($path).Open())
    try { $reader.ReadToEnd() } finally { $reader.Dispose() }
}
function Get-Value($cell) {
    if(-not $cell){return ''}
    $value=$cell.SelectSingleNode("./*[local-name()='v']").InnerText
    if($cell.t -eq 's'){return $strings[[int]$value]}
    if($cell.t -eq 'inlineStr'){return ($cell.SelectNodes(".//*[local-name()='t']")|ForEach-Object InnerText)-join ''}
    return $value
}
try{
    [xml]$book=Read-Part 'xl/workbook.xml'
    [xml]$relationships=Read-Part 'xl/_rels/workbook.xml.rels'
    [xml]$shared=Read-Part 'xl/sharedStrings.xml'
    $strings=@($shared.SelectNodes("//*[local-name()='si']")|ForEach-Object{($_.SelectNodes(".//*[local-name()='t']")|ForEach-Object InnerText)-join''})
    $sheet=$book.SelectSingleNode("//*[local-name()='sheet' and @name='Roles & Teams']")
    $id=$sheet.GetAttribute('id','http://schemas.openxmlformats.org/officeDocument/2006/relationships')
    $part=$relationships.SelectSingleNode("//*[local-name()='Relationship' and @Id='$id']").Target
    [xml]$xml=Read-Part "xl/$part"
    $headers=@{}
    foreach($cell in $xml.SelectNodes("//*[local-name()='row'][@r='4']/*[local-name()='c']")){
        $header=Get-Value $cell
        if($header){$headers[$header.Trim()]=$cell.r -replace '[0-9]+$',''}
    }
    $nameCol=$headers['Display Name']
    if(-not $nameCol){$nameCol=$headers['Nama / Posisi']}
    $fullCol=$headers['Nama Lengkap']
    $roleCol=$headers['Jabatan']
    $focusCol=($headers.Keys|Where-Object{$_ -match 'Tanggung Jawab'}|ForEach-Object{$headers[$_]}) | Select-Object -First 1
    $birthCol=($headers.Keys|Where-Object{$_ -match 'Birth.+Date|Date.+Birth|Tanggal Lahir'}|ForEach-Object{$headers[$_]}) | Select-Object -First 1
    function Field($row,$col) {
        if($col){Get-Value ($row.SelectSingleNode("./*[local-name()='c'][@r='$col$($row.r)']"))}
    }
    $today=[datetime]'2026-12-10'
    $culture=[cultureinfo]::InvariantCulture
    $members=@(foreach($row in $xml.SelectNodes("//*[local-name()='row']")){
        if([int]$row.r -lt 5){continue}
        $name=Field $row $nameCol
        if(-not $name){continue}
        $value=Field $row $birthCol
        $serial=0.0
        $birth=[datetime]::MinValue
        if([double]::TryParse($value,[Globalization.NumberStyles]::Float,$culture,[ref]$serial) -and $serial -gt 20000 -and $serial -lt $today.ToOADate()){
            $birth=[datetime]::FromOADate([Math]::Floor($serial))
        } elseif($value){
            foreach($format in @('d/M/yyyy','d-M-yyyy','yyyy-MM-dd')){
                if([datetime]::TryParseExact($value,$format,$culture,[Globalization.DateTimeStyles]::None,[ref]$birth)){break}
            }
        }
        $age=$null
        if($birth -gt [datetime]'1900-01-01'){
            $age=$today.Year-$birth.Year
            if($birth.AddYears($age) -gt $today){$age--}
        }
        [ordered]@{nama=$name;namaLengkap=(Field $row $fullCol);jabatan=(Field $row $roleCol);fokus=(Field $row $focusCol);umur=$age;hasBirth=[bool]$value}
        if($name -like '*Cantika*Laurie*'){break}
    })
    [ordered]@{columns=@($headers.Keys|Sort-Object);members=$members}|ConvertTo-Json -Depth 4
} finally {$zip.Dispose()}
