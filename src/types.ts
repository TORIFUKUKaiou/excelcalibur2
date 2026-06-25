export interface TableItem {
  no: string;
  name: string;
  quantity: string;
  unit: string;
  price: string;
  amount: string;
  remarks: string;
}

export interface DocumentInfo {
  number?: string;
  date?: string;
  recipient?: string;
  subject?: string;
  totalAmount?: string;
}

export interface ExtractedData {
  title: string;
  documentInfo?: DocumentInfo;
  items: TableItem[];
}
