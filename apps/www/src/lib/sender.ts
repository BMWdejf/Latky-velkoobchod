/** The parts of an e-mail sender such as `Látky <poptavky@firma.cz>`. */
export type Sender = { name: string; local: string; domain: string };

export const parseSender = (value: string): Sender => {
  const named = /^(.*)<([^<>]*)>$/.exec(value.trim());
  const [name, address] = named
    ? [named[1]?.trim() ?? "", named[2] ?? ""]
    : ["", value.trim()];
  const [local = "", domain = ""] = address.split("@");
  return { name, local, domain };
};

/** Empty when there is no address part, so the sender is cleared. */
export const buildSender = ({ name, local, domain }: Sender): string => {
  if (!local) {
    return "";
  }
  const address = `${local}@${domain}`;
  const cleanName = name.replace(/[<>\r\n]/g, "").trim();
  return cleanName ? `${cleanName} <${address}>` : address;
};
