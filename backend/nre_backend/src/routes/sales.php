<?php
declare(strict_types=1);

function dateRange(Request $r, string $col, array &$w, array &$p): void
{
    foreach (['from' => '>=', 'to' => '<='] as $k => $op) {
        $v = (string)$r->q($k, '');
        if ($v !== '') { if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $v)) throw new ApiException('VALIDATION', "Invalid $k date", 422, [$k => 'Use YYYY-MM-DD']); $w[] = "$col $op ?"; $p[] = $v; }
    }
}

// ---- orders
Router::add('GET', '/orders', 'S', function (Request $r) {
    [$page, $per, $off] = paging($r, 25, 100);
    $w = ['1=1']; $p = [];
    if (in_array($s = (string)$r->q('status', ''), ['quotation', 'confirmed', 'delivered', 'invoiced', 'cancelled'], true)) { $w[] = 'o.status=?'; $p[] = $s; }
    if ($c = (int)$r->q('customer_id', 0)) { $w[] = 'o.customer_id=?'; $p[] = $c; }
    if ($q = trim((string)$r->q('q', ''))) { $w[] = '(o.order_no LIKE ? OR c.name LIKE ? OR o.po_no LIKE ?)'; $p = array_merge($p, [like($q), like($q), like($q)]); }
    dateRange($r, 'o.order_date', $w, $p);
    $where = implode(' AND ', $w);
    $total = (int)Db::val("SELECT COUNT(*) FROM sales_orders o JOIN customers c ON c.id=o.customer_id WHERE $where", $p);
    $rows = Db::all(OrderService::SELECT . " WHERE $where ORDER BY o.id DESC LIMIT $per OFFSET $off", $p);
    listResponse(array_map(fn($o) => OrderService::row($o) + ['items' => []], $rows), $page, $per, $total);
});
Router::add('POST', '/orders', 'S', function (Request $r) { $id = OrderService::create($r->body); Response::ok(OrderService::get($id), null, 201); });
Router::add('GET', '/orders/{id}', 'S', fn(Request $r) => Response::ok(OrderService::get((int)$r->params['id'])));
Router::add('PUT', '/orders/{id}', 'S', function (Request $r) { $id = (int)$r->params['id']; OrderService::update($id, $r->body); Response::ok(OrderService::get($id)); });
Router::add('POST', '/orders/{id}/status', 'S', function (Request $r) {
    $v = new V($r->body); $to = $v->enum('status', ['quotation', 'confirmed', 'delivered', 'cancelled'], true); $v->done();
    $id = (int)$r->params['id']; OrderService::setStatus($id, (string)$to); Response::ok(OrderService::get($id));
});
Router::add('POST', '/orders/{id}/convert', 'S', function (Request $r) { $inv = OrderService::convert((int)$r->params['id']); Response::ok(['invoice_id' => $inv], null, 201); });

// ---- invoices
Router::add('GET', '/invoices', 'S', function (Request $r) {
    [$page, $per, $off] = paging($r, 25, 100);
    $w = ['1=1']; $p = [];
    if (in_array($s = (string)$r->q('status', ''), ['draft', 'due', 'partial', 'paid', 'cancelled'], true)) { $w[] = 'i.status=?'; $p[] = $s; }
    if ($c = (int)$r->q('customer_id', 0)) { $w[] = 'i.customer_id=?'; $p[] = $c; }
    if ($q = trim((string)$r->q('q', ''))) { $w[] = '(i.invoice_no LIKE ? OR c.name LIKE ? OR i.po_no LIKE ?)'; $p = array_merge($p, [like($q), like($q), like($q)]); }
    dateRange($r, 'i.invoice_date', $w, $p);
    $where = implode(' AND ', $w);
    $total = (int)Db::val("SELECT COUNT(*) FROM invoices i JOIN customers c ON c.id=i.customer_id WHERE $where", $p);
    $rows = Db::all("SELECT i.*, c.name AS customer_name FROM invoices i JOIN customers c ON c.id=i.customer_id WHERE $where ORDER BY i.id DESC LIMIT $per OFFSET $off", $p);
    listResponse(array_map([Shape::class, 'invoiceRow'], $rows), $page, $per, $total);
});
Router::add('POST', '/invoices', 'S', function (Request $r) { $id = InvoiceService::create($r->body); Response::ok(InvoiceService::get($id), null, 201); });
Router::add('GET', '/invoices/{id}', 'S', fn(Request $r) => Response::ok(InvoiceService::get((int)$r->params['id'])));
Router::add('PUT', '/invoices/{id}', 'S', function (Request $r) { $id = (int)$r->params['id']; InvoiceService::update($id, $r->body); Response::ok(InvoiceService::get($id)); });
Router::add('DELETE', '/invoices/{id}', 'M', function (Request $r) { InvoiceService::deleteDraft((int)$r->params['id']); Response::ok(['ok' => true]); });
Router::add('POST', '/invoices/{id}/confirm', 'S', function (Request $r) { $res = InvoiceService::confirm((int)$r->params['id']); Response::ok($res['invoice'] + ['warnings' => $res['warnings']]); });
Router::add('POST', '/invoices/{id}/cancel', 'M', function (Request $r) {
    $v = new V($r->body); $reason = $v->str('reason', true, 3, 300); $v->done();
    $id = (int)$r->params['id']; InvoiceService::cancel($id, (string)$reason); Response::ok(InvoiceService::get($id));
});
Router::add('POST', '/invoice-items/{id}/return', 'M', function (Request $r) {
    $v = new V($r->body); $q = $v->num('quantity', true, 0.001); $note = $v->str('note', false, 0, 300); $v->done();
    $res = InvoiceService::itemReturn((int)$r->params['id'], (string)$q, $note); Response::ok(['credit_note' => Shape::paymentById((int)$res['payment_id'])], null, 201);
});
Router::add('POST', '/invoices/{id}/payments', 'S', function (Request $r) {
    $id = (int)$r->params['id']; $pid = PaymentService::add($id, $r->body);
    Response::ok(Shape::paymentById($pid), null, 201);
});

// ---- payments
Router::add('GET', '/payments', 'S', function (Request $r) {
    [$page, $per, $off] = paging($r, 25, 100);
    $w = ['1=1']; $p = [];
    if ($c = (int)$r->q('customer_id', 0)) { $w[] = 'p.customer_id=?'; $p[] = $c; }
    if ($m = (string)$r->q('method', '')) { $w[] = 'p.method=?'; $p[] = $m; }
    dateRange($r, 'p.payment_date', $w, $p);
    $where = implode(' AND ', $w);
    $total = (int)Db::val("SELECT COUNT(*) FROM payments p WHERE $where", $p);
    $rows = Db::all(Shape::PAYMENT_SELECT . " WHERE $where ORDER BY p.id DESC LIMIT $per OFFSET $off", $p);
    listResponse(array_map([Shape::class, 'payment'], $rows), $page, $per, $total);
});
Router::add('GET', '/payments/{id}', 'S', function (Request $r) {
    $p = needRow(Db::one(Shape::PAYMENT_SELECT . ' WHERE p.id=?', [(int)$r->params['id']]), 'Payment');
    $o = Shape::payment($p);
    $o['invoice'] = $p['invoice_id'] ? InvoiceService::get((int)$p['invoice_id']) : null; $o['company'] = Shape::company();
    Response::ok($o);
});
Router::add('PUT', '/payments/{id}', 'M', function (Request $r) { $id = (int)$r->params['id']; PaymentService::update($id, $r->body); Response::ok(Shape::paymentById($id)); });
Router::add('DELETE', '/payments/{id}', 'M', function (Request $r) { PaymentService::delete((int)$r->params['id']); Response::ok(['ok' => true]); });

// ---- challans
/** Per-challan quantities (partial deliveries). Created on first use so an old database keeps working. */
function challanEnsure(): void
{
    static $done = false;
    if ($done) return;
    $done = true;
    if (Db::one("SHOW TABLES LIKE 'delivery_challan_items'")) return;   // normal case: no DDL, so no implicit commit inside a transaction
    Db::exec("CREATE TABLE IF NOT EXISTS delivery_challan_items (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT, challan_id BIGINT UNSIGNED NOT NULL, invoice_item_id BIGINT UNSIGNED NOT NULL, quantity DECIMAL(14,3) NOT NULL,
        PRIMARY KEY (id), KEY idx_dci_challan (challan_id), KEY idx_dci_item (invoice_item_id),
        CONSTRAINT fk_dci_challan FOREIGN KEY (challan_id) REFERENCES delivery_challans(id) ON DELETE CASCADE,
        CONSTRAINT fk_dci_item FOREIGN KEY (invoice_item_id) REFERENCES invoice_items(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}
Router::add('POST', '/invoices/{id}/challans', 'S', function (Request $r) {
    challanEnsure();
    $id = (int)$r->params['id']; $inv = needRow(Db::one('SELECT * FROM invoices WHERE id=?', [$id]), 'Invoice');
    if (!in_array($inv['status'], ['due', 'partial', 'paid'], true)) throw new ApiException('NOT_CONFIRMED', 'Challan can only be made for a confirmed invoice', 409);
    $v = new V($r->body); $date = $v->date('challan_date') ?? date('Y-m-d'); $veh = $v->str('vehicle_no', false, 0, 40); $drv = $v->str('driver_name', false, 0, 100); $rec = $v->str('received_by', false, 0, 100); $note = $v->str('note', false, 0, 400);
    $given = $r->body['items'] ?? null; $v->done();
    // remaining = invoiced - already sent on earlier challans
    $rows = Db::all('SELECT it.id, it.quantity, COALESCE((SELECT SUM(d.quantity) FROM delivery_challan_items d WHERE d.invoice_item_id=it.id),0) AS sent FROM invoice_items it WHERE it.invoice_id=? ORDER BY it.sort_order, it.id', [$id]);
    $remaining = []; foreach ($rows as $x) $remaining[(int)$x['id']] = round((float)$x['quantity'] - (float)$x['sent'], 3);
    if (!array_filter($remaining, fn($q) => $q > 0.0004)) throw new ApiException('FULLY_DELIVERED', 'Every item on this invoice has already been delivered', 409);
    $lines = [];
    if ($given === null) { foreach ($remaining as $iid => $q) if ($q > 0.0004) $lines[$iid] = $q; }   // no list sent: deliver everything still pending
    else {
        if (!is_array($given)) throw new ApiException('VALIDATION', 'Items must be a list', 422, ['items' => 'Invalid']);
        foreach ($given as $g) {
            $iid = (int)($g['invoice_item_id'] ?? 0); $q = $g['quantity'] ?? 0;
            if (!isset($remaining[$iid])) throw new ApiException('VALIDATION', 'Unknown invoice item', 422, ['items' => 'Unknown item']);
            if (!is_numeric($q) || (float)$q < 0) throw new ApiException('VALIDATION', 'Quantity must be a number', 422, ['items' => 'Invalid quantity']);
            $q = round((float)$q, 3); if ($q <= 0) continue;
            if ($q > $remaining[$iid] + 0.0004) throw new ApiException('OVER_DELIVERY', 'Delivery quantity is more than the pending quantity (' . rtrim(rtrim(number_format($remaining[$iid], 3, '.', ''), '0'), '.') . ')', 422, ['items' => 'More than pending']);
            $lines[$iid] = ($lines[$iid] ?? 0) + $q;
        }
        if (!$lines) throw new ApiException('VALIDATION', 'Enter the delivery quantity for at least one item', 422, ['items' => 'Enter a quantity']);
    }
    $cid = Db::tx(function () use ($id, $date, $veh, $drv, $rec, $note, $lines) {
        $cid = Db::insert('delivery_challans', ['challan_no' => Numbering::next('challan'), 'invoice_id' => $id, 'challan_date' => $date, 'vehicle_no' => $veh, 'driver_name' => $drv, 'received_by' => $rec, 'note' => $note, 'created_by' => Auth::id()]);
        foreach ($lines as $iid => $q) Db::insert('delivery_challan_items', ['challan_id' => $cid, 'invoice_item_id' => $iid, 'quantity' => $q]);
        return $cid;
    });
    Audit::log('delivery_challans', 'INSERT', $cid);
    Response::ok(Shape::challan(Db::one('SELECT * FROM delivery_challans WHERE id=?', [$cid])), null, 201);
});
Router::add('GET', '/challans/{id}', 'S', function (Request $r) {
    $c = needRow(Db::one('SELECT ch.*, i.invoice_no, i.invoice_date, i.buyer_ref, i.po_no, i.style_no, i.customer_id FROM delivery_challans ch JOIN invoices i ON i.id=ch.invoice_id WHERE ch.id=?', [(int)$r->params['id']]), 'Challan');
    $o = Shape::challan($c) + ['invoice_no' => $c['invoice_no'], 'invoice_date' => $c['invoice_date'], 'buyer_ref' => $c['buyer_ref'], 'po_no' => $c['po_no'], 'style_no' => $c['style_no']];
    $o['customer'] = Shape::customerById((int)$c['customer_id']);
    $o['company'] = Shape::company();
    challanEnsure();
    $own = Db::all('SELECT d.invoice_item_id, d.quantity AS qty, it.description, it.unit_code, it.quantity AS ordered, (SELECT v.sku FROM product_variants v WHERE v.id=it.variant_id) AS sku,
            (SELECT COALESCE(SUM(d2.quantity),0) FROM delivery_challan_items d2 WHERE d2.invoice_item_id=d.invoice_item_id AND d2.challan_id <= d.challan_id) AS upto
        FROM delivery_challan_items d JOIN invoice_items it ON it.id=d.invoice_item_id WHERE d.challan_id=? ORDER BY it.sort_order, it.id', [(int)$c['id']]);
    if ($own) {
        // Partial-delivery challan: shows what is on THIS challan, plus how much of each line is delivered so far.
        $o['items'] = array_map(fn($x) => ['description' => $x['description'], 'unit_code' => Shape::nz($x['unit_code']), 'quantity' => Shape::dec($x['qty'], 3), 'sku' => Shape::nz($x['sku']),
            'ordered_qty' => Shape::dec($x['ordered'], 3), 'delivered_to_date' => Shape::dec($x['upto'], 3), 'balance_qty' => Shape::dec(max((float)$x['ordered'] - (float)$x['upto'], 0), 3)], $own);
    } else {
        // Challan made before partial deliveries existed: lists every invoice item, as it always did.
        $o['items'] = array_map(fn($x) => ['description' => $x['description'], 'unit_code' => Shape::nz($x['unit_code']), 'quantity' => Shape::dec($x['quantity'], 3), 'sku' => Shape::nz($x['sku'])],
            Db::all('SELECT description, unit_code, quantity, (SELECT v.sku FROM product_variants v WHERE v.id=invoice_items.variant_id) AS sku FROM invoice_items WHERE invoice_id=? ORDER BY sort_order, id', [$c['invoice_id']]));
    }
    Response::ok($o);
});

Router::add('DELETE', '/orders/{id}', 'M', function (Request $r) {
    $id = (int)$r->params['id']; $o = needRow(Db::one('SELECT status FROM sales_orders WHERE id=?', [$id]), 'Order');
    if (!in_array($o['status'], ['quotation', 'cancelled'], true)) throw new ApiException('IN_USE', 'Only quotations or cancelled orders can be deleted. Cancel the order first.', 409);
    if ((int)Db::val('SELECT COUNT(*) FROM invoices WHERE order_id=?', [$id]) > 0) throw new ApiException('IN_USE', 'This order already has an invoice.', 409);
    Db::tx(function () use ($id) { Db::exec('DELETE FROM sales_order_items WHERE order_id=?', [$id]); Db::exec('DELETE FROM sales_orders WHERE id=?', [$id]); });
    Audit::log('sales_orders', 'DELETE', $id); Response::ok(['ok' => true]);
});
