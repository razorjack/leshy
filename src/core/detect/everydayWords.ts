// Given names and surnames that are also everyday or technical words. Alone
// they are left to the model, which reads the sentence around them.
const EVERYDAY = new Set(
  "will mark grace rose hope faith frank bill page grant chase summer april august june may art dean major price case long young king brown green white black gray grey bush cook baker miller mason carter cooper taylor smith field fields hill wood woods stone banks bond booth cash child church cross day diamond dollar fox gold good hall hardy head holiday house hunt hunter james joy lane law little love marsh max mercy miles moon morning nice noble north olive park parks pace penny pepper piper pope power powers queen ray read reason rich ridge river rivers robin rock rob rush sage sharp short silver sky small snow son south spring star steel storm strong sun swift tab wall ward ware waters wave way weeks wells west wild winter wise wolf worth root user admin test demo null info data table service client server default system core main node react ruby rails java python swift docker jenkins salem alter chance christian dick drew early ford gene gay guy hank harry jack jean jerry jimmy john josh ken lance lee mike nick pat pierce randy skip sandy sue ted terry tony trace victor wade van von der den del las los".split(
    " ",
  ),
);

export const isEverydayWord = (word: string): boolean => EVERYDAY.has(word.toLowerCase());
