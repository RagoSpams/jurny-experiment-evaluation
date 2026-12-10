export async function GET() {
  return new Response(
    'customer_id,variant,question,customer_response,converted\r\ncustomer_001,A,"Would you purchase with a $5 shipping fee?","I completed the purchase.",1\r\ncustomer_002,B,"Would you purchase with free shipping?","I left without purchasing.",0\r\n',
    {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition":
          'attachment; filename="jurny-customer-template.csv"',
      },
    },
  );
}
