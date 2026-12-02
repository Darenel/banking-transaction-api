package dev.darenel.banking;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;
@Repository
public class PostgresBanking implements BankingPort {
 private final JdbcTemplate db;
 public PostgresBanking(JdbcTemplate db){this.db=db;}
 private static final RowMapper<Account> ACCOUNT=(r,n)->new Account(r.getObject("id",UUID.class),r.getString("owner"),r.getString("currency"),r.getBigDecimal("balance"));
 private static final RowMapper<Transfer> TRANSFER=(r,n)->new Transfer(r.getObject("id",UUID.class),r.getObject("from_id",UUID.class),r.getObject("to_id",UUID.class),r.getBigDecimal("amount"),r.getString("currency"),r.getObject("created_at",java.time.OffsetDateTime.class).toString());
 public List<Account> accounts(int limit,int offset){return db.query("select * from accounts order by id limit ? offset ?",ACCOUNT,limit,offset);}
 public List<Transfer> transfers(int limit,int offset){return db.query("select * from transfers order by created_at desc,id limit ? offset ?",TRANSFER,limit,offset);}
 public List<Entry> entries(UUID account,int limit,int offset){return db.query("select * from ledger_entries where account_id=? order by created_at desc,id limit ? offset ?",(r,n)->new Entry(r.getObject("id",UUID.class),r.getObject("transfer_id",UUID.class),r.getObject("account_id",UUID.class),r.getString("direction"),r.getBigDecimal("amount"),r.getObject("created_at",java.time.OffsetDateTime.class).toString()),account,limit,offset);}
 public boolean claim(String key,UUID from,UUID to,BigDecimal amount){return db.update("insert into transfer_requests(key,from_id,to_id,amount) values(?,?,?,?) on conflict(key) do nothing",key,from,to,amount)==1;}
 public Transfer replay(String key,UUID from,UUID to,BigDecimal amount){
  var rows=db.query("select t.* from transfers t join transfer_requests r on r.key=t.request_key where r.key=? and r.from_id=? and r.to_id=? and r.amount=?",TRANSFER,key,from,to,amount);
  if(rows.isEmpty())throw new Problem(409,"IDEMPOTENCY_CONFLICT","Key reused with a different transfer");
  return rows.getFirst();
 }
 public List<Account> lockAccounts(UUID from,UUID to){return db.query("select * from accounts where id in (?,?) order by id for update",ACCOUNT,from,to);}
 public void updateBalance(UUID id,BigDecimal balance){db.update("update accounts set balance=? where id=?",balance,id);}
 public Transfer book(String key,UUID from,UUID to,BigDecimal amount,String currency){
  UUID id=UUID.randomUUID();
  db.update("insert into transfers(id,request_key,from_id,to_id,amount,currency) values(?,?,?,?,?,?)",id,key,from,to,amount,currency);
  db.update("insert into ledger_entries(id,transfer_id,account_id,direction,amount) values(?,?,?,?,?),(?,?,?,?,?)",UUID.randomUUID(),id,from,"DEBIT",amount,UUID.randomUUID(),id,to,"CREDIT",amount);
  return db.queryForObject("select * from transfers where id=?",TRANSFER,id);
 }
}
